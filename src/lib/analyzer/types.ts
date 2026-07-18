import type { FoodItem } from '../types'

export interface AnalysisResult {
  items: FoodItem[]
  modelId: string
  latencyMs: number
}

export interface NutritionAnalyzer {
  readonly id: string
  analyze(photo: Blob): Promise<AnalysisResult>
}

/** Thrown when an analyzer backend is not available in this environment. */
export class AnalyzerUnavailableError extends Error {
  constructor(analyzerId: string, detail?: string) {
    super(
      `Analyzer "${analyzerId}" is unavailable${detail ? `: ${detail}` : ''}`,
    )
    this.name = 'AnalyzerUnavailableError'
  }
}
