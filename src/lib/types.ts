export interface FoodItem {
  id: string
  name: string
  emoji?: string
  calories: number
  protein: number
  carbs: number
  fat: number
  /** 0..1 — how confident the analyzer is in this item */
  confidence: number
  /** Portion multiplier the user chose, 1 when unchanged. Optional so old data loads. */
  portion?: number
}

export interface Meal {
  id: string
  /** ms since epoch */
  timestamp: number
  photoDataUrl?: string
  items: FoodItem[]
  note?: string
  /** true when the user left the sheet without confirming ("check me"). Counted in totals. */
  provisional?: boolean
}

export interface DayLog {
  /** YYYY-MM-DD (local) */
  date: string
  meals: Meal[]
}

export interface Goals {
  calories: number
  protein: number
  carbs: number
  fat: number
}

export interface MacroTotals {
  calories: number
  protein: number
  carbs: number
  fat: number
}

export function mealTotals(meal: Meal): MacroTotals {
  return meal.items.reduce<MacroTotals>(
    (acc, item) => ({
      calories: acc.calories + item.calories,
      protein: acc.protein + item.protein,
      carbs: acc.carbs + item.carbs,
      fat: acc.fat + item.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

export function dayTotals(day: DayLog): MacroTotals {
  return day.meals.reduce<MacroTotals>(
    (acc, meal) => {
      const t = mealTotals(meal)
      return {
        calories: acc.calories + t.calories,
        protein: acc.protein + t.protein,
        carbs: acc.carbs + t.carbs,
        fat: acc.fat + t.fat,
      }
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

/** Local-time YYYY-MM-DD key for a Date or epoch-ms timestamp. */
export function toDateKey(input: Date | number): string {
  const d = typeof input === 'number' ? new Date(input) : input
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
