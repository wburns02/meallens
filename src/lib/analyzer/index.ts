import { CloudAnalyzer, cloudAnalyzerUrl } from './cloud'
import { MockAnalyzer } from './mock'
import { NativeAnalyzer, nativeAnalyzerAvailable } from './native'
import type { NutritionAnalyzer } from './types'

export { AnalyzerUnavailableError } from './types'
export type { AnalysisResult, NutritionAnalyzer } from './types'
export { CloudAnalyzer } from './cloud'
export { MockAnalyzer } from './mock'
export { NativeAnalyzer } from './native'

let cached: NutritionAnalyzer | null = null

/**
 * Pick the best available analyzer: native (on-device Apple Intelligence)
 * → cloud (VITE_ANALYZER_URL) → mock demo model. Memoized.
 */
export function getAnalyzer(): NutritionAnalyzer {
  if (!cached) {
    if (nativeAnalyzerAvailable()) {
      cached = new NativeAnalyzer()
    } else if (cloudAnalyzerUrl()) {
      cached = new CloudAnalyzer()
    } else {
      cached = new MockAnalyzer()
    }
  }
  return cached
}

/** Human-readable source label for a modelId, for display in the UI. */
export function analyzerSourceLabel(id: string): string {
  switch (id) {
    case 'apple-fm-v1':
      return 'On-device Apple Intelligence'
    case 'cloud-v1':
      return 'Cloud'
    case 'mock-v1':
      return 'Demo model'
    default:
      return 'Unknown model'
  }
}
