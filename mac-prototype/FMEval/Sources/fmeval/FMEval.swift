// FMEval — CLI entry point and option parsing.
//
// Usage:
//   swift run fmeval run --photos <dir> --truth truth.csv --out results.csv [--model onDevice|cloud]
//
// Deliberately dependency-free (no swift-argument-parser): this kit must
// build and run first try on a machine where no iteration is possible.

import Foundation

struct EvalError: Error, CustomStringConvertible {
    let message: String
    init(_ message: String) { self.message = message }
    var description: String { message }
}

enum ModelChoice: String {
    case onDevice
    case cloud
}

struct CLIOptions {
    var photosDir: URL
    var truthCSV: URL
    var outCSV: URL
    var model: ModelChoice = .onDevice
    var timeoutSeconds: Double = 120
    var force: Bool = false

    static let usage = """
    usage: fmeval run --photos <dir> --truth truth.csv --out results.csv \
    [--model onDevice|cloud] [--timeout <seconds>] [--force]

      --photos   directory of meal photos (.jpg/.jpeg/.png/.heic)
      --truth    ground-truth CSV (existence-checked here; scoring is score.py's job)
      --out      results CSV, appended to; photos already present are skipped
      --model    onDevice (default) or cloud (Private Cloud Compute; see README)
      --timeout  per-photo timeout in seconds (default 120)
      --force    re-run photos already present in the results CSV
    """

    static func parse(_ args: [String]) throws -> CLIOptions {
        guard args.first == "run" else {
            throw EvalError("unknown or missing subcommand\n\(usage)")
        }
        var photos: String?
        var truth: String?
        var out: String?
        var model: ModelChoice = .onDevice
        var timeout: Double = 120
        var force = false

        var i = 1
        func value(for flag: String) throws -> String {
            i += 1
            guard i < args.count else { throw EvalError("\(flag) requires a value\n\(usage)") }
            return args[i]
        }
        while i < args.count {
            switch args[i] {
            case "--photos": photos = try value(for: "--photos")
            case "--truth": truth = try value(for: "--truth")
            case "--out": out = try value(for: "--out")
            case "--model":
                let raw = try value(for: "--model")
                guard let parsed = ModelChoice(rawValue: raw) else {
                    throw EvalError("--model must be onDevice or cloud (got \"\(raw)\")")
                }
                model = parsed
            case "--timeout":
                let raw = try value(for: "--timeout")
                guard let parsed = Double(raw), parsed > 0 else {
                    throw EvalError("--timeout must be a positive number of seconds")
                }
                timeout = parsed
            case "--force": force = true
            case "-h", "--help": throw EvalError(usage)
            default: throw EvalError("unknown argument \(args[i])\n\(usage)")
            }
            i += 1
        }

        guard let photos = photos else { throw EvalError("--photos is required\n\(usage)") }
        guard let truth = truth else { throw EvalError("--truth is required\n\(usage)") }
        guard let out = out else { throw EvalError("--out is required\n\(usage)") }

        let cwd = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
        var options = CLIOptions(
            photosDir: URL(fileURLWithPath: photos, relativeTo: cwd).standardizedFileURL,
            truthCSV: URL(fileURLWithPath: truth, relativeTo: cwd).standardizedFileURL,
            outCSV: URL(fileURLWithPath: out, relativeTo: cwd).standardizedFileURL
        )
        options.model = model
        options.timeoutSeconds = timeout
        options.force = force

        var isDir: ObjCBool = false
        guard FileManager.default.fileExists(atPath: options.photosDir.path, isDirectory: &isDir),
              isDir.boolValue else {
            throw EvalError("--photos: \(options.photosDir.path) is not a directory")
        }
        guard FileManager.default.fileExists(atPath: options.truthCSV.path) else {
            throw EvalError("--truth: \(options.truthCSV.path) does not exist")
        }
        return options
    }
}

func logLine(_ message: String) {
    print(message)
    // Keep progress visible even when stdout is piped.
    fflush(stdout)
}

func logError(_ message: String) {
    FileHandle.standardError.write(Data(("fmeval: " + message + "\n").utf8))
}

@main
struct FMEval {
    static func main() async {
        let args = Array(CommandLine.arguments.dropFirst())
        do {
            let options = try CLIOptions.parse(args)
            try await runEval(options: options)
        } catch let error as EvalError {
            logError(error.message)
            exit(2)
        } catch {
            logError(String(describing: error))
            exit(1)
        }
    }
}

func runEval(options: CLIOptions) async throws {
    let photoExtensions: Set<String> = ["jpg", "jpeg", "png", "heic"]
    let all = try FileManager.default.contentsOfDirectory(
        at: options.photosDir,
        includingPropertiesForKeys: nil,
        options: [.skipsHiddenFiles]
    )
    let photos = all
        .filter { photoExtensions.contains($0.pathExtension.lowercased()) }
        .sorted { $0.lastPathComponent < $1.lastPathComponent }

    guard !photos.isEmpty else {
        throw EvalError("no photos (.jpg/.jpeg/.png/.heic) found in \(options.photosDir.path)")
    }

    var writer = try ResultsWriter(url: options.outCSV)
    let alreadyDone: Set<String> = options.force ? [] : writer.existingPhotoNames()

    logLine("fmeval: \(photos.count) photo(s), model=\(options.model.rawValue), " +
            "timeout=\(Int(options.timeoutSeconds))s, out=\(options.outCSV.path)")
    if !alreadyDone.isEmpty {
        logLine("fmeval: skipping \(alreadyDone.count) photo(s) already in results (use --force to redo)")
    }

    var okCount = 0
    var errCount = 0

    for photoURL in photos {
        let name = photoURL.lastPathComponent
        if alreadyDone.contains(name) { continue }

        do {
            let image = try loadDownscaledImage(at: photoURL, maxLongEdge: 640)
            let started = Date()
            let items = try await withTimeout(seconds: options.timeoutSeconds) {
                try await analyzePhoto(image: image, model: options.model)
            }
            let latencyMs = Int((Date().timeIntervalSince(started) * 1000).rounded())

            let row = ResultRow(
                photo: name,
                model: options.model.rawValue,
                latencyMs: latencyMs,
                items: items,
                error: nil
            )
            try writer.append(row)
            okCount += 1
            logLine(String(
                format: "  ok   %@  %d item(s)  %d kcal  P%d C%d F%d  %.1fs",
                name, items.count, row.totalCalories, row.totalProtein,
                row.totalCarbs, row.totalFat, Double(latencyMs) / 1000
            ))
        } catch {
            // Guardrail refusals, timeouts, unreadable images: record and continue.
            let message = String(describing: error)
            let row = ResultRow(photo: name, model: options.model.rawValue,
                                latencyMs: 0, items: [], error: message)
            try writer.append(row)
            errCount += 1
            logLine("  FAIL \(name): \(message)")
        }
    }

    logLine("fmeval: done. \(okCount) ok, \(errCount) failed, " +
            "\(alreadyDone.count) skipped. Next: python3 score.py --results \(options.outCSV.lastPathComponent) --truth \(options.truthCSV.lastPathComponent)")
}

/// Race an async operation against a wall-clock timeout.
func withTimeout<T: Sendable>(
    seconds: Double,
    _ operation: @escaping @Sendable () async throws -> T
) async throws -> T {
    try await withThrowingTaskGroup(of: T.self) { group in
        group.addTask { try await operation() }
        group.addTask {
            try await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
            throw EvalError("timed out after \(Int(seconds))s")
        }
        guard let first = try await group.next() else {
            throw EvalError("task group returned no result")
        }
        group.cancelAll()
        return first
    }
}
