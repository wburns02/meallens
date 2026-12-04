import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { clearPortionMemory } from './portionMemory'
import { toDateKey, type DayLog, type FoodItem, type Goals, type Meal } from './types'

const STORAGE_KEY = 'meallens.v1'

export const DEFAULT_GOALS: Goals = {
  calories: 2200,
  protein: 140,
  carbs: 220,
  fat: 75,
}

interface PersistedState {
  logs: DayLog[]
  goals: Goals
}

export interface Store {
  logs: DayLog[]
  goals: Goals
  addMeal: (meal: Meal) => void
  deleteMeal: (dateKey: string, mealId: string) => void
  /** Clear the provisional ("check me") flag on a meal. */
  confirmMeal: (dateKey: string, mealId: string) => void
  updateGoals: (g: Goals) => void
  clearAll: () => void
  /** Consecutive days ending today-or-yesterday with >=1 meal logged. */
  streak: number
  todayLog: DayLog
}

// ---------------------------------------------------------------------------
// Persistence
// ---------------------------------------------------------------------------

/** A finite number, or the fallback. Stored macros feed arithmetic and text. */
function num(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback
}

/** Keep only object items, with a string name and numeric macros. */
function sanitizeItems(raw: unknown[]): FoodItem[] {
  return raw
    .filter((it): it is Partial<FoodItem> => !!it && typeof it === 'object')
    .map((it, i) => ({
      ...it,
      id: typeof it.id === 'string' ? it.id : `item-${i}`,
      name: typeof it.name === 'string' ? it.name : 'Unnamed item',
      calories: num(it.calories),
      protein: num(it.protein),
      carbs: num(it.carbs),
      fat: num(it.fat),
      confidence: num(it.confidence, 0.5),
      ...(it.portion === undefined ? {} : { portion: num(it.portion, 1) || 1 }),
    }))
}

/** Each goal a positive finite number, else its default. */
function sanitizeGoals(raw: unknown): Goals {
  const g = raw && typeof raw === 'object' ? (raw as Partial<Goals>) : {}
  const pick = (k: keyof Goals) => {
    const v = num(g[k], DEFAULT_GOALS[k])
    return v > 0 ? v : DEFAULT_GOALS[k]
  }
  return { calories: pick('calories'), protein: pick('protein'), carbs: pick('carbs'), fat: pick('fat') }
}

/** Keep only well-formed days and meals, so one bad record cannot blank the app. */
function sanitizeLogs(raw: unknown): DayLog[] {
  if (!Array.isArray(raw)) return []
  const out: DayLog[] = []
  for (const d of raw as unknown[]) {
    if (!d || typeof d !== 'object') continue
    const day = d as Partial<DayLog>
    if (typeof day.date !== 'string' || !Array.isArray(day.meals)) continue
    const meals = day.meals
      .filter(
        (m) => !!m && typeof m === 'object' && typeof m.id === 'string' && Array.isArray(m.items),
      )
      .map((m) => ({ ...m, items: sanitizeItems(m.items) }))
    out.push({ ...day, date: day.date, meals } as DayLog)
  }
  return out
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>
      return {
        logs: sanitizeLogs(parsed.logs),
        goals: sanitizeGoals(parsed.goals),
      }
    }
  } catch {
    // corrupted storage — fall through to a clean slate
  }
  return { logs: [], goals: DEFAULT_GOALS }
}

/** Drop the photo from the oldest meal that still has one. False if none left. */
function dropOldestPhoto(logs: DayLog[]): DayLog[] | null {
  const order = [...logs].sort((a, b) => a.date.localeCompare(b.date))
  for (const day of order) {
    const idx = day.meals.findIndex((m) => m.photoDataUrl)
    if (idx === -1) continue
    return logs.map((d) =>
      d === day
        ? {
            ...d,
            meals: d.meals.map((m, i) => {
              if (i !== idx) return m
              const { photoDataUrl: _drop, ...rest } = m
              void _drop
              return rest
            }),
          }
        : d,
    )
  }
  return null
}

/**
 * Persist, never throw. iOS gives localStorage about 5 MB; every meal photo
 * is a ~60 KB thumbnail, so a long history can fill it. When it is full,
 * drop thumbnails from the oldest meals (the meals and macros stay) until the
 * write fits. A throw here would run inside a React effect and blank the app.
 */
function saveState(state: PersistedState): void {
  let logs = state.logs
  for (let i = 0; i < 2000; i += 1) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, logs }))
      return
    } catch {
      const trimmed = dropOldestPhoto(logs)
      if (!trimmed) return
      logs = trimmed
    }
  }
}

// ---------------------------------------------------------------------------
// Demo seed (?seed=demo) — powers Playwright and dev preview
// ---------------------------------------------------------------------------

let demoIdCounter = 0
function demoId(prefix: string): string {
  demoIdCounter += 1
  return `${prefix}-${demoIdCounter}`
}

function item(
  name: string,
  emoji: string,
  calories: number,
  protein: number,
  carbs: number,
  fat: number,
  confidence: number,
): FoodItem {
  return { id: demoId('fi'), name, emoji, calories, protein, carbs, fat, confidence }
}

/** A rotating menu of plausible meals; index-picked so days vary. */
function demoMealFor(dayOffset: number, slot: number, timestamp: number): Meal {
  const menus: FoodItem[][] = [
    [
      item('Rolled oats', '🥣', 220, 8, 38, 4, 0.93),
      item('Blueberries', '🫐', 62, 1, 15, 0, 0.88),
      item('Almond butter', '🥜', 98, 3, 3, 9, 0.74),
    ],
    [
      item('Grilled chicken breast', '🍗', 284, 43, 0, 11, 0.95),
      item('Jasmine rice', '🍚', 205, 4, 45, 0, 0.91),
      item('Avocado (half)', '🥑', 120, 1, 6, 11, 0.86),
    ],
    [
      item('Cheeseburger', '🍔', 540, 28, 41, 29, 0.9),
      item('French fries', '🍟', 365, 4, 48, 17, 0.94),
    ],
    [
      item('Salmon fillet', '🐟', 367, 40, 0, 22, 0.92),
      item('Sauteed greens', '🥬', 68, 4, 8, 3, 0.79),
      item('Quinoa', '🌾', 222, 8, 39, 4, 0.83),
    ],
    [
      item('Greek yogurt', '🥛', 146, 20, 8, 4, 0.9),
      item('Granola', '🌰', 190, 5, 28, 7, 0.81),
      item('Honey', '🍯', 64, 0, 17, 0, 0.7),
    ],
    [
      item('Chicken burrito', '🌯', 620, 34, 62, 24, 0.87),
      item('Pico de gallo', '🍅', 25, 1, 5, 0, 0.68),
    ],
    [
      item('Margherita pizza (2 slices)', '🍕', 540, 22, 62, 22, 0.89),
      item('Side salad', '🥗', 90, 2, 8, 6, 0.77),
    ],
    [
      item('Scrambled eggs (2)', '🍳', 182, 12, 2, 14, 0.94),
      item('Sourdough toast', '🍞', 160, 6, 30, 1, 0.9),
      item('Orange juice', '🍊', 110, 2, 26, 0, 0.85),
    ],
    [
      item('Beef stir-fry', '🥡', 410, 32, 18, 23, 0.84),
      item('White rice', '🍚', 205, 4, 45, 0, 0.92),
    ],
    [
      item('Protein shake', '🥤', 180, 30, 9, 3, 0.88),
      item('Banana', '🍌', 105, 1, 27, 0, 0.96),
    ],
  ]
  const items = menus[(dayOffset * 3 + slot * 7) % menus.length]
  const notes = ['', '', 'post-workout', '', 'ate out', '']
  const note = notes[(dayOffset + slot) % notes.length]
  return {
    id: demoId('meal'),
    timestamp,
    items: items.map((it) => ({ ...it, id: demoId('fi') })),
    ...(note ? { note } : {}),
  }
}

function buildDemoState(): PersistedState {
  const logs: DayLog[] = []
  const now = new Date()
  for (let dayOffset = 8; dayOffset >= 0; dayOffset -= 1) {
    const d = new Date(now)
    d.setDate(d.getDate() - dayOffset)
    const isToday = dayOffset === 0
    // Past days: 2-3 meals. Today: partially filled (breakfast + lunch).
    const slots = isToday ? [8, 12.5] : dayOffset % 3 === 0 ? [8, 13, 19] : [9, 13.5, 18.5].slice(0, 2 + (dayOffset % 2))
    const meals = slots.map((hour, slot) => {
      const t = new Date(d)
      t.setHours(Math.floor(hour), Math.round((hour % 1) * 60), 0, 0)
      return demoMealFor(dayOffset, slot, t.getTime())
    })
    logs.push({ date: toDateKey(d), meals })
  }
  return { logs, goals: DEFAULT_GOALS }
}

function initialState(): PersistedState {
  if (new URLSearchParams(window.location.search).get('seed') === 'demo') {
    const seeded = buildDemoState()
    saveState(seeded)
    return seeded
  }
  return loadState()
}

// ---------------------------------------------------------------------------
// Streak
// ---------------------------------------------------------------------------

function computeStreak(logs: DayLog[]): number {
  const daysWithMeals = new Set(
    logs.filter((l) => l.meals.length > 0).map((l) => l.date),
  )
  const cursor = new Date()
  // A streak may end today or yesterday (today just hasn't been logged yet).
  if (!daysWithMeals.has(toDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1)
  }
  let streak = 0
  while (daysWithMeals.has(toDateKey(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const StoreContext = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(initialState)

  // Persist on every mutation.
  useEffect(() => {
    saveState(state)
  }, [state])

  const addMeal = useCallback((meal: Meal) => {
    setState((prev) => {
      const key = toDateKey(meal.timestamp)
      const existing = prev.logs.find((l) => l.date === key)
      const logs = existing
        ? prev.logs.map((l) =>
            l.date === key ? { ...l, meals: [...l.meals, meal] } : l,
          )
        : [...prev.logs, { date: key, meals: [meal] }].sort((a, b) =>
            a.date.localeCompare(b.date),
          )
      return { ...prev, logs }
    })
  }, [])

  const deleteMeal = useCallback((dateKey: string, mealId: string) => {
    setState((prev) => ({
      ...prev,
      logs: prev.logs
        .map((l) =>
          l.date === dateKey
            ? { ...l, meals: l.meals.filter((m) => m.id !== mealId) }
            : l,
        )
        .filter((l) => l.meals.length > 0),
    }))
  }, [])

  const confirmMeal = useCallback((dateKey: string, mealId: string) => {
    setState((prev) => ({
      ...prev,
      logs: prev.logs.map((l) =>
        l.date === dateKey
          ? {
              ...l,
              meals: l.meals.map((m) => {
                if (m.id !== mealId || !m.provisional) return m
                const confirmed = { ...m }
                delete confirmed.provisional
                return confirmed
              }),
            }
          : l,
      ),
    }))
  }, [])

  const updateGoals = useCallback((g: Goals) => {
    setState((prev) => ({ ...prev, goals: g }))
  }, [])

  const clearAll = useCallback(() => {
    setState({ logs: [], goals: DEFAULT_GOALS })
    clearPortionMemory()
  }, [])

  const value = useMemo<Store>(() => {
    const todayKey = toDateKey(new Date())
    const todayLog =
      state.logs.find((l) => l.date === todayKey) ?? { date: todayKey, meals: [] }
    return {
      logs: state.logs,
      goals: state.goals,
      addMeal,
      deleteMeal,
      confirmMeal,
      updateGoals,
      clearAll,
      streak: computeStreak(state.logs),
      todayLog,
    }
  }, [state, addMeal, deleteMeal, confirmMeal, updateGoals, clearAll])

  return createElement(StoreContext.Provider, { value }, children)
}

export function useStore(): Store {
  const store = useContext(StoreContext)
  if (!store) {
    throw new Error('useStore must be used inside <StoreProvider>')
  }
  return store
}
