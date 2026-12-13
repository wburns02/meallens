import { CloudAnalyzer, cloudAnalyzerUrl } from './cloud'
import { MockAnalyzer } from './mock'
import { NativeAnalyzer, nativeAnalyzerAvailable } from './native'
import { AnalyzerUnavailableError, type AnalysisResult, type NutritionAnalyzer } from './types'
import { isAndroid } from '../platform'

export { AnalyzerUnavailableError } from './types'
export type { AnalysisResult, NutritionAnalyzer } from './types'
export { CloudAnalyzer } from './cloud'
export { MockAnalyzer } from './mock'
export { NativeAnalyzer } from './native'

function candidates(): NutritionAnalyzer[] {
  const list: NutritionAnalyzer[] = []
  if (nativeAnalyzerAvailable()) list.push(new NativeAnalyzer())
  if (cloudAnalyzerUrl()) {
    // A baked analyzer URL means this is a real build. Never fall through to
    // the demo meal table — that turned a grapefruit into spaghetti.
    list.push(new CloudAnalyzer())
  } else {
    list.push(new MockAnalyzer())
  }
  return list
}

/**
 * Preference-ordered fallback chain: native (on-device Apple Intelligence)
 * → cloud (VITE_ANALYZER_URL) → mock demo model.
 *
 * Presence is not ability: on iOS the native plugin is registered but rejects
 * until the device runs iOS 27 with the Foundation Models wiring, so each
 * analyze() walks the chain past AnalyzerUnavailableError and remembers the
 * first analyzer that actually answers.
 */
class FallbackAnalyzer implements NutritionAnalyzer {
  private chain = candidates()
  private working: NutritionAnalyzer | null = null

  get id(): string {
    return (this.working ?? this.chain[0]).id
  }

  async analyze(photo: Blob): Promise<AnalysisResult> {
    if (this.working) return this.working.analyze(photo)
    let lastErr: unknown = null
    for (const analyzer of this.chain) {
      try {
        const result = await analyzer.analyze(photo)
        this.working = analyzer
        return result
      } catch (err) {
        if (err instanceof AnalyzerUnavailableError) {
          lastErr = err
          continue
        }
        throw err
      }
    }
    throw lastErr ?? new AnalyzerUnavailableError('none', 'no analyzer in chain')
  }
}

let cached: FallbackAnalyzer | null = null

export function getAnalyzer(): NutritionAnalyzer {
  if (!cached) cached = new FallbackAnalyzer()
  return cached
}

/** Preference-ordered analyzer ids for the current runtime (presence, not ability). */
export function analyzerChainIds(): string[] {
  return candidates().map((a) => a.id)
}

/** Human-readable source label for a modelId, for display in the UI. */
export function analyzerSourceLabel(id: string): string {
  switch (id) {
    case 'apple-fm-v1':
      return 'On-device Apple Intelligence'
    case 'apple-mac-v1':
      return 'Apple Intelligence on your Mac'
    case 'cloud-v1':
    case 'local-vl-v1':
      // Play users never see the hardware name; iOS keeps the original label.
      return isAndroid() ? 'Private vision server' : 'Local 3090 vision'
    case 'mock-v1':
      return 'Demo model'
    default:
      return 'Unknown model'
  }
}
