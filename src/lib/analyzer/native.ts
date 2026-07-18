import type { FoodItem } from '../types'
import {
  AnalyzerUnavailableError,
  type AnalysisResult,
  type NutritionAnalyzer,
} from './types'

const PLUGIN_NAME = 'FoundationModelsAnalyzer'

interface CapacitorGlobal {
  isPluginAvailable?: (name: string) => boolean
  Plugins?: {
    FoundationModelsAnalyzer?: {
      analyze: (options: { imageBase64: string }) => Promise<{ items?: FoodItem[] }>
    }
  }
}

function capacitor(): CapacitorGlobal | undefined {
  return (window as { Capacitor?: CapacitorGlobal }).Capacitor
}

export function nativeAnalyzerAvailable(): boolean {
  const cap = capacitor()
  return cap?.isPluginAvailable?.(PLUGIN_NAME) === true
}

async function blobToBase64(photo: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result as string
      // Strip the "data:<mime>;base64," prefix.
      resolve(dataUrl.slice(dataUrl.indexOf(',') + 1))
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(photo)
  })
}

export class NativeAnalyzer implements NutritionAnalyzer {
  readonly id = 'apple-fm-v1'

  async analyze(photo: Blob): Promise<AnalysisResult> {
    const plugin = capacitor()?.Plugins?.FoundationModelsAnalyzer
    if (!nativeAnalyzerAvailable() || !plugin) {
      throw new AnalyzerUnavailableError(this.id, 'Capacitor plugin missing')
    }
    const started = performance.now()
    try {
      const imageBase64 = await blobToBase64(photo)
      const result = await plugin.analyze({ imageBase64 })
      if (!Array.isArray(result.items)) {
        throw new Error('malformed plugin response: missing items[]')
      }
      return {
        items: result.items,
        modelId: this.id,
        latencyMs: Math.round(performance.now() - started),
      }
    } catch (err) {
      if (err instanceof AnalyzerUnavailableError) throw err
      throw new AnalyzerUnavailableError(
        this.id,
        err instanceof Error ? err.message : String(err),
      )
    }
  }
}
