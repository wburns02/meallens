// Results CSV: one row per photo, appended as the run progresses so a
// crash mid-run loses nothing (re-running skips completed photos).

import Foundation

/// Plain Codable mirror of the @Generable FoodItemGen so the rest of the
/// program never touches FoundationModels types directly.
struct FoodItemResult: Codable {
    var name: String
    var calories: Int
    var protein: Int
    var carbs: Int
    var fat: Int
    var confidence: Double
}

struct ResultRow {
    var photo: String
    var model: String
    var latencyMs: Int
    var items: [FoodItemResult]
    var error: String?

    var totalCalories: Int { items.reduce(0) { $0 + $1.calories } }
    var totalProtein: Int { items.reduce(0) { $0 + $1.protein } }
    var totalCarbs: Int { items.reduce(0) { $0 + $1.carbs } }
    var totalFat: Int { items.reduce(0) { $0 + $1.fat } }
}

struct ResultsWriter {
    static let header = "photo,model,latency_ms,item_count,total_kcal,total_protein,total_carbs,total_fat,items_json,error"

    private let url: URL
    private let handle: FileHandle

    init(url: URL) throws {
        self.url = url
        let fm = FileManager.default
        let isNew = !fm.fileExists(atPath: url.path)
        if isNew {
            let dir = url.deletingLastPathComponent()
            try fm.createDirectory(at: dir, withIntermediateDirectories: true)
            try (Self.header + "\n").write(to: url, atomically: true, encoding: .utf8)
        }
        self.handle = try FileHandle(forWritingTo: url)
        try handle.seekToEnd()
    }

    /// Photo names already recorded (any outcome), for skip-on-rerun.
    func existingPhotoNames() -> Set<String> {
        guard let text = try? String(contentsOf: url, encoding: .utf8) else { return [] }
        var names = Set<String>()
        for line in text.split(separator: "\n").dropFirst() {
            // The photo column is first and our filenames never contain
            // commas or quotes, so a prefix split is safe here.
            if let first = line.split(separator: ",", maxSplits: 1).first, !first.isEmpty {
                names.insert(String(first))
            }
        }
        return names
    }

    mutating func append(_ row: ResultRow) throws {
        let itemsJSON: String
        if row.items.isEmpty {
            itemsJSON = "[]"
        } else {
            let encoder = JSONEncoder()
            encoder.outputFormatting = [.sortedKeys]
            let data = try encoder.encode(row.items)
            itemsJSON = String(data: data, encoding: .utf8) ?? "[]"
        }
        let fields: [String] = [
            row.photo,
            row.model,
            String(row.latencyMs),
            String(row.items.count),
            String(row.totalCalories),
            String(row.totalProtein),
            String(row.totalCarbs),
            String(row.totalFat),
            itemsJSON,
            row.error ?? "",
        ]
        let line = fields.map(csvEscape).joined(separator: ",") + "\n"
        try handle.write(contentsOf: Data(line.utf8))
        // Flush per row: the run may be killed at any time.
        try handle.synchronize()
    }
}

func csvEscape(_ field: String) -> String {
    if field.contains(",") || field.contains("\"") || field.contains("\n") || field.contains("\r") {
        return "\"" + field.replacingOccurrences(of: "\"", with: "\"\"") + "\""
    }
    return field
}
