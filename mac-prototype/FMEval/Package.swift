// swift-tools-version: 6.2
// FMEval — Foundation Models go/no-go evaluation harness for MealLens.
// Requires Xcode 27 beta (macOS 27 SDK) to build the multimodal path,
// but the manifest itself only demands the macOS 26 platform so the
// package resolves cleanly on any Xcode >= 26.
import PackageDescription

let package = Package(
    name: "FMEval",
    platforms: [
        .macOS(.v26)
    ],
    targets: [
        .executableTarget(
            name: "fmeval",
            path: "Sources/fmeval",
            swiftSettings: [
                // Swift 5 language mode: strict-concurrency findings stay
                // warnings instead of errors. This kit must build first try
                // on a machine where no iteration is possible.
                .swiftLanguageMode(.v5)
            ]
        )
    ]
)
