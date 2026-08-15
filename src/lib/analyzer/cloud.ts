import type { FoodItem } from '../types'
import {
  AnalyzerUnavailableError,
  type AnalysisResult,
  type NutritionAnalyzer,
} from './types'

export function cloudAnalyzerUrl(): string | undefined {
  const url = import.meta.env.VITE_ANALYZER_URL as string | undefined
  return url && url.length > 0 ? url : undefined
}

export class CloudAnalyzer implements NutritionAnalyzer {
  readonly id = 'cloud-v1'

  async analyze(photo: Blob): Promise<AnalysisResult> {
    const url = cloudAnalyzerUrl()
    if (!url) {
      throw new AnalyzerUnavailableError(this.id, 'VITE_ANALYZER_URL not set')
    }
    const started = performance.now()
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': photo.type || 'application/octet-stream' },
        body: photo,
      })
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
      const data = (await res.json()) as { items?: FoodItem[] }
      if (!Array.isArray(data.items)) {
        throw new Error('malformed response: missing items[]')
      }
      return {
        items: data.items,
        modelId: (data as { modelId?: string }).modelId || this.id,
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
