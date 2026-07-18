// Foundation Models analyzer.
//
// All FoundationModels usage lives in this file behind
// `#if canImport(FoundationModels)`. On any toolchain/OS without the
// framework, `analyzePhoto` throws a clear runtime error instead.
//
// The @Generable schema and the instructions text intentionally MATCH the
// production Capacitor plugin sketch
// (ios/App/App/FoundationModelsAnalyzer/FoundationModelsAnalyzerPlugin.swift)
// so this eval measures the same thing the app will ship.

import Foundation
import CoreGraphics

/// The production prompt. Keep in sync with the app plugin.
let analyzerInstructions = """
You are a nutrition analysis assistant for a meal-logging app. \
Look at the meal photo and identify each distinct food item you can see. \
For each item, estimate calories (kcal), protein (g), carbohydrates (g), \
and fat (g) for the visible portion size only, using visual cues such as \
plate size and item volume. If you are unsure between two similar foods, \
choose the more common one and lower your confidence. Do not include \
items that are not visible in the photo. Do not include drinks unless \
one is clearly visible.
"""

let analyzerPromptText = "Analyze this meal photo and estimate its nutrition."

#if canImport(FoundationModels)
import FoundationModels

@Generable
struct FoodItemGen {
    @Guide(description: "Short name of the food item, e.g. \"grilled chicken breast\"")
    var name: String
    @Guide(description: "Estimated calories (kcal) for the visible portion")
    var calories: Int
    @Guide(description: "Estimated protein in grams for the visible portion")
    var protein: Int
    @Guide(description: "Estimated carbohydrates in grams for the visible portion")
    var carbs: Int
    @Guide(description: "Estimated fat in grams for the visible portion")
    var fat: Int
    @Guide(description: "Confidence in this estimate from 0.0 to 1.0")
    var confidence: Double
}

@Generable
struct FoodAnalysis {
    @Guide(description: "Every distinct food item visible in the photo")
    var items: [FoodItemGen]
}

// =====================================================================
// !!! UNVERIFIED API — CHECK AGAINST THE REAL macOS 27 SDK FIRST !!!
//
// Image input to LanguageModelSession is the one Foundation Models
// surface this kit could not be validated against (it is new in the
// iOS 27 / macOS 27 SDKs). The guess below mirrors Apple's Prompt
// builder pattern: an image segment appended after the text segment.
//
// If it does not compile, THIS FUNCTION is the only place to fix.
// Things to try, in order:
//   1. Autocomplete on `Prompt {` — look for an image/attachment segment
//      type (e.g. `Prompt.Image(...)`, `ImageSegment(cgImage:)`, or a
//      PromptRepresentable conformance on CGImage/NSImage).
//   2. Autocomplete on `session.respond(` — a newer overload may take
//      attachments/images as a separate parameter.
//   3. Apple docs: FoundationModels > LanguageModelSession > multimodal
//      prompts, and the WWDC26 "Foundation Models" session sample code.
// =====================================================================
@available(macOS 27.0, *)
func makeImagePrompt(text: String, image: CGImage) -> Prompt {
    // Ground truth from the macOS 27 SDK (swift-api-digester dump):
    // FoundationModels.Attachment<ImageAttachmentContent> has
    // init(_: CGImage, orientation: CGImagePropertyOrientation?) and is
    // PromptRepresentable, so it composes directly in the Prompt builder.
    Prompt {
        text
        Attachment(image, orientation: nil).label("meal photo")
    }
}

func analyzePhoto(image: CGImage, model: ModelChoice) async throws -> [FoodItemResult] {
    guard #available(macOS 27.0, *) else {
        throw EvalError("Foundation Models image input requires macOS 27. Run on macOS 27+ / Xcode 27 beta.")
    }

    switch model {
    case .onDevice:
        break
    case .cloud:
        // Third-party Private Cloud Compute access needs the PCC
        // entitlement (see README) and its Swift API surface was not
        // public when this kit was written. Wire it here once granted —
        // expected shape is an alternate model passed to
        // LanguageModelSession(model:...), e.g. something like:
        //   let session = LanguageModelSession(model: <PCC model>, instructions: ...)
        // Everything downstream (prompt, schema, CSV) is model-agnostic.
        throw EvalError("--model cloud is not wired yet: it requires the Private Cloud Compute entitlement (see README, \"PCC entitlement\") and the PCC session API. Use --model onDevice for the go/no-go run.")
    }

    switch SystemLanguageModel.default.availability {
    case .available:
        break
    case .unavailable(let reason):
        throw EvalError("On-device model unavailable (\(String(describing: reason))). Enable Apple Intelligence in System Settings > Apple Intelligence & Siri, then wait for the model download to finish.")
    @unknown default:
        throw EvalError("On-device model availability unknown. Enable Apple Intelligence in System Settings.")
    }

    if #available(macOS 27.0, *) {
        let session = LanguageModelSession(instructions: analyzerInstructions)
        let prompt = makeImagePrompt(text: analyzerPromptText, image: image)
        let response = try await session.respond(
            to: prompt,
            generating: FoodAnalysis.self,
            options: GenerationOptions(temperature: 0.1)
        )
        return response.content.items.map { item in
            FoodItemResult(
                name: item.name,
                calories: item.calories,
                protein: item.protein,
                carbs: item.carbs,
                fat: item.fat,
                confidence: item.confidence
            )
        }
    } else {
        throw EvalError("Foundation Models image input requires macOS 27. Run on macOS 27+ / Xcode 27 beta.")
    }
}

#else

func analyzePhoto(image: CGImage, model: ModelChoice) async throws -> [FoodItemResult] {
    _ = image
    _ = model
    throw EvalError("FoundationModels framework is not available in this toolchain. Run on macOS 27+ / Xcode 27 beta with Apple Intelligence enabled.")
}

#endif
