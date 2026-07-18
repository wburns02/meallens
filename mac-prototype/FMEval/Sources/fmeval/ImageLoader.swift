// Image loading + downscale via ImageIO (no AppKit dependency).
//
// Mirrors the MealLens app pipeline (src/pages/today/AnalyzeSheet.tsx):
// photos are capped at 640 px on the long edge before hitting the model,
// so the eval sees the same effective resolution the app will.

import Foundation
import CoreGraphics
import ImageIO

func loadDownscaledImage(at url: URL, maxLongEdge: Int) throws -> CGImage {
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil) else {
        throw EvalError("could not open image \(url.lastPathComponent)")
    }
    let options: [CFString: Any] = [
        // Always produce a thumbnail from the full image (never the embedded
        // EXIF thumbnail, which can be tiny/cropped).
        kCGImageSourceCreateThumbnailFromImageAlways: true,
        // Apply EXIF orientation so phone photos come out upright.
        kCGImageSourceCreateThumbnailWithTransform: true,
        kCGImageSourceThumbnailMaxPixelSize: maxLongEdge,
        kCGImageSourceShouldCacheImmediately: true,
    ]
    guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else {
        throw EvalError("could not decode image \(url.lastPathComponent)")
    }
    return image
}
