import Foundation
import UIKit
import Capacitor
#if canImport(FoundationModels)
import FoundationModels
#endif

/// Native food-photo analyzer backed by Apple's on-device FoundationModels
/// framework (iOS 27+). The JS layer calls `FoundationModelsAnalyzer.analyze`
/// with a base64-encoded photo; on devices/SDKs without FoundationModels the
/// plugin rejects with code "UNAVAILABLE" and the web NativeAnalyzer falls
/// back to its non-native path.
///
/// Registration: this is a local plugin compiled into the App target (not an
/// npm package), so `cap sync` will NOT list it in capacitor.config.json's
/// packageClassList (the CLI regenerates that list from node_modules and wipes
/// manual entries). It is registered the Capacitor 7 way instead:
/// `MainViewController.capacitorDidLoad()` calls
/// `bridge?.registerPluginInstance(FoundationModelsAnalyzerPlugin())`.
@objc(FoundationModelsAnalyzerPlugin)
public class FoundationModelsAnalyzerPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FoundationModelsAnalyzer"
    public let jsName = "FoundationModelsAnalyzer"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "analyze", returnType: CAPPluginReturnPromise)
    ]

    /// analyze({ imageBase64: String }) -> Promise<{ items: [...] }>
    @objc public func analyze(_ call: CAPPluginCall) {
        guard let imageBase64 = call.getString("imageBase64"), !imageBase64.isEmpty else {
            call.reject("imageBase64 is required", "BAD_INPUT")
            return
        }

        // Accept both raw base64 and data-URL form ("data:image/jpeg;base64,...").
        let payload: String
        if let commaIndex = imageBase64.firstIndex(of: ",") {
            payload = String(imageBase64[imageBase64.index(after: commaIndex)...])
        } else {
            payload = imageBase64
        }

        guard let imageData = Data(base64Encoded: payload, options: .ignoreUnknownCharacters),
              let image = UIImage(data: imageData) else {
            call.reject("imageBase64 could not be decoded into an image", "BAD_IMAGE")
            return
        }

        #if canImport(FoundationModels)
        if #available(iOS 27.0, *) {
            analyzeWithFoundationModels(image: image, call: call)
        } else {
            call.reject("FoundationModels requires iOS 27", "UNAVAILABLE")
        }
        #else
        _ = image
        call.reject("FoundationModels requires iOS 27", "UNAVAILABLE")
        #endif
    }

    #if canImport(FoundationModels)
    @available(iOS 27.0, *)
    private func analyzeWithFoundationModels(image: UIImage, call: CAPPluginCall) {
        // ------------------------------------------------------------------
        // Best-effort implementation sketch (to be wired up + verified on a
        // device running iOS 27 with Apple Intelligence enabled).
        //
        // Guided generation types:
        //
        //   @Generable
        //   struct FoodItemGen {
        //       @Guide(description: "Name of the food item")
        //       var name: String
        //       @Guide(description: "Estimated calories (kcal)")
        //       var calories: Int
        //       @Guide(description: "Estimated protein in grams")
        //       var protein: Double
        //       @Guide(description: "Estimated carbohydrates in grams")
        //       var carbs: Double
        //       @Guide(description: "Estimated fat in grams")
        //       var fat: Double
        //       @Guide(description: "Confidence 0.0-1.0 in this estimate")
        //       var confidence: Double
        //   }
        //
        //   @Generable
        //   struct FoodAnalysis {
        //       @Guide(description: "Every distinct food item visible in the photo")
        //       var items: [FoodItemGen]
        //   }
        //
        // Session + prompt (image input requires the iOS 27 FoundationModels
        // multimodal surface):
        //
        //   Task {
        //       do {
        //           guard SystemLanguageModel.default.availability == .available else {
        //               call.reject("On-device model unavailable", "UNAVAILABLE")
        //               return
        //           }
        //           let session = LanguageModelSession(
        //               instructions: """
        //               You are a nutrition analyst. Identify each food item in the
        //               photo and estimate calories, protein, carbs, and fat per item.
        //               """
        //           )
        //           let prompt = Prompt {
        //               "Analyze this meal photo and estimate its nutrition."
        //               // SDK-verified: Attachment(_: CGImage, orientation:) is
        //               // PromptRepresentable (FoundationModels.Attachment<ImageAttachmentContent>)
        //               Attachment(cgImage, orientation: nil).label("meal photo")
        //           }
        //           let response = try await session.respond(
        //               to: prompt,
        //               generating: FoodAnalysis.self
        //           )
        //           let items = response.content.items.map { item in
        //               [
        //                   "name": item.name,
        //                   "calories": item.calories,
        //                   "protein": item.protein,
        //                   "carbs": item.carbs,
        //                   "fat": item.fat,
        //                   "confidence": item.confidence,
        //               ] as [String: Any]
        //           }
        //           call.resolve(["items": items])
        //       } catch {
        //           call.reject("Analysis failed: \(error.localizedDescription)", "ANALYSIS_FAILED")
        //       }
        //   }
        //
        // ------------------------------------------------------------------
        // Until the sketch above is verified against the real iOS 27 API
        // surface, reject with UNAVAILABLE so the JS layer takes its fallback
        // path (same behavior as devices without FoundationModels).
        _ = image
        call.reject("FoundationModels requires iOS 27", "UNAVAILABLE")
    }
    #endif
}
