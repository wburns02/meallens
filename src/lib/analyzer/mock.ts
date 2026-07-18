import type { FoodItem } from '../types'
import type { AnalysisResult, NutritionAnalyzer } from './types'

interface MockItem {
  name: string
  emoji: string
  calories: number
  protein: number
  carbs: number
  fat: number
  confidence: number
}

/** ~10 realistic meals with real-world macro numbers (2-4 items each). */
const MEAL_TABLE: MockItem[][] = [
  [
    { name: 'Grilled chicken breast', emoji: '🍗', calories: 284, protein: 43, carbs: 0, fat: 11, confidence: 0.95 },
    { name: 'Jasmine rice', emoji: '🍚', calories: 205, protein: 4, carbs: 45, fat: 0, confidence: 0.91 },
    { name: 'Avocado (half)', emoji: '🥑', calories: 120, protein: 1, carbs: 6, fat: 11, confidence: 0.84 },
  ],
  [
    { name: 'Rolled oats', emoji: '🥣', calories: 220, protein: 8, carbs: 38, fat: 4, confidence: 0.93 },
    { name: 'Blueberries', emoji: '🫐', calories: 62, protein: 1, carbs: 15, fat: 0, confidence: 0.88 },
    { name: 'Almond butter', emoji: '🥜', calories: 98, protein: 3, carbs: 3, fat: 9, confidence: 0.71 },
  ],
  [
    { name: 'Cheeseburger', emoji: '🍔', calories: 540, protein: 28, carbs: 41, fat: 29, confidence: 0.92 },
    { name: 'French fries', emoji: '🍟', calories: 365, protein: 4, carbs: 48, fat: 17, confidence: 0.94 },
    { name: 'Ketchup', emoji: '🍅', calories: 20, protein: 0, carbs: 5, fat: 0, confidence: 0.62 },
  ],
  [
    { name: 'Salmon fillet', emoji: '🐟', calories: 367, protein: 40, carbs: 0, fat: 22, confidence: 0.9 },
    { name: 'Sauteed greens', emoji: '🥬', calories: 68, protein: 4, carbs: 8, fat: 3, confidence: 0.78 },
  ],
  [
    { name: 'Margherita pizza (2 slices)', emoji: '🍕', calories: 540, protein: 22, carbs: 62, fat: 22, confidence: 0.89 },
    { name: 'Side salad', emoji: '🥗', calories: 90, protein: 2, carbs: 8, fat: 6, confidence: 0.73 },
    { name: 'Ranch dressing', emoji: '🥫', calories: 130, protein: 0, carbs: 2, fat: 14, confidence: 0.65 },
  ],
  [
    { name: 'Scrambled eggs (2)', emoji: '🍳', calories: 182, protein: 12, carbs: 2, fat: 14, confidence: 0.94 },
    { name: 'Sourdough toast', emoji: '🍞', calories: 160, protein: 6, carbs: 30, fat: 1, confidence: 0.9 },
    { name: 'Bacon (2 strips)', emoji: '🥓', calories: 86, protein: 6, carbs: 0, fat: 7, confidence: 0.87 },
    { name: 'Orange juice', emoji: '🍊', calories: 110, protein: 2, carbs: 26, fat: 0, confidence: 0.8 },
  ],
  [
    { name: 'Chicken burrito', emoji: '🌯', calories: 620, protein: 34, carbs: 62, fat: 24, confidence: 0.86 },
    { name: 'Chips & guacamole', emoji: '🥑', calories: 340, protein: 4, carbs: 32, fat: 22, confidence: 0.75 },
  ],
  [
    { name: 'Spaghetti bolognese', emoji: '🍝', calories: 520, protein: 27, carbs: 58, fat: 19, confidence: 0.88 },
    { name: 'Parmesan', emoji: '🧀', calories: 42, protein: 4, carbs: 0, fat: 3, confidence: 0.69 },
    { name: 'Garlic bread', emoji: '🥖', calories: 180, protein: 4, carbs: 24, fat: 8, confidence: 0.82 },
  ],
  [
    { name: 'Greek yogurt', emoji: '🥛', calories: 146, protein: 20, carbs: 8, fat: 4, confidence: 0.91 },
    { name: 'Granola', emoji: '🌰', calories: 190, protein: 5, carbs: 28, fat: 7, confidence: 0.79 },
    { name: 'Honey', emoji: '🍯', calories: 64, protein: 0, carbs: 17, fat: 0, confidence: 0.64 },
  ],
  [
    { name: 'Poke bowl (ahi tuna)', emoji: '🍣', calories: 410, protein: 32, carbs: 44, fat: 12, confidence: 0.85 },
    { name: 'Edamame', emoji: '🫛', calories: 120, protein: 11, carbs: 9, fat: 5, confidence: 0.9 },
    { name: 'Spicy mayo', emoji: '🥫', calories: 90, protein: 0, carbs: 1, fat: 10, confidence: 0.66 },
  ],
]

const FAKE_LATENCY_MS = 700

/** Deterministic byte-sum hash — same photo always maps to the same meal. */
async function hashBlob(photo: Blob): Promise<number> {
  const bytes = new Uint8Array(await photo.arrayBuffer())
  let sum = 0
  for (let i = 0; i < bytes.length; i += 1) {
    sum = (sum + bytes[i]) % 0xffffffff
  }
  return sum
}

export class MockAnalyzer implements NutritionAnalyzer {
  readonly id = 'mock-v1'

  async analyze(photo: Blob): Promise<AnalysisResult> {
    const started = performance.now()
    const hash = await hashBlob(photo)
    const meal = MEAL_TABLE[hash % MEAL_TABLE.length]
    const items: FoodItem[] = meal.map((m, i) => ({
      id: `${this.id}-${hash}-${i}`,
      ...m,
    }))
    const elapsed = performance.now() - started
    await new Promise((resolve) =>
      setTimeout(resolve, Math.max(0, FAKE_LATENCY_MS - elapsed)),
    )
    return {
      items,
      modelId: this.id,
      latencyMs: Math.round(performance.now() - started),
    }
  }
}
