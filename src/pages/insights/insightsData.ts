import { dayTotals, mealTotals, toDateKey, type DayLog } from '../../lib/types'

// ---------------------------------------------------------------------------
// Pure selectors over the store's DayLog[] — every function tolerates sparse
// data (missing days read as 0, empty windows return nulls, never NaN).
// ---------------------------------------------------------------------------

export interface DayPoint {
  key: string
  /** Weekday initial, e.g. "M". */
  label: string
  kcal: number
  logged: boolean
  isToday: boolean
}

const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const

/** The last `n` calendar days (oldest first), zero-filled where unlogged. */
export function lastNDays(logs: DayLog[], n: number): DayPoint[] {
  const byDate = new Map(logs.map((l) => [l.date, l]))
  const today = new Date()
  const out: DayPoint[] = []
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const key = toDateKey(d)
    const log = byDate.get(key)
    const logged = !!log && log.meals.length > 0
    out.push({
      key,
      label: WEEKDAY_INITIALS[d.getDay()],
      kcal: logged ? Math.round(dayTotals(log).calories) : 0,
      logged,
      isToday: i === 0,
    })
  }
  return out
}

export interface WeekStats {
  /** Average kcal across logged days, or null when nothing is logged. */
  avgKcal: number | null
  /** Logged days within ±10% of the calorie goal. */
  onTarget: number
  loggedDays: number
}

export function weekStats(days: DayPoint[], goalKcal: number): WeekStats {
  const logged = days.filter((d) => d.logged)
  const avgKcal =
    logged.length > 0
      ? Math.round(logged.reduce((sum, d) => sum + d.kcal, 0) / logged.length)
      : null
  const onTarget =
    goalKcal > 0
      ? logged.filter((d) => Math.abs(d.kcal - goalKcal) <= goalKcal * 0.1)
          .length
      : 0
  return { avgKcal, onTarget, loggedDays: logged.length }
}

/** Day logs (with meals) that fall inside the last `n` calendar days. */
function logsInWindow(logs: DayLog[], n: number): DayLog[] {
  const floor = new Date()
  floor.setDate(floor.getDate() - (n - 1))
  const floorKey = toDateKey(floor)
  return logs.filter((l) => l.meals.length > 0 && l.date >= floorKey)
}

export interface MacroBalanceData {
  /** Average grams per logged day. */
  avgProtein: number
  avgCarbs: number
  avgFat: number
  /** Calorie-weighted shares summing to ~100, or null with no data. */
  shares: { protein: number; carbs: number; fat: number } | null
  loggedDays: number
}

export function macroBalance(logs: DayLog[], n = 30): MacroBalanceData {
  const window = logsInWindow(logs, n)
  if (window.length === 0) {
    return { avgProtein: 0, avgCarbs: 0, avgFat: 0, shares: null, loggedDays: 0 }
  }
  let protein = 0
  let carbs = 0
  let fat = 0
  for (const day of window) {
    const t = dayTotals(day)
    protein += t.protein
    carbs += t.carbs
    fat += t.fat
  }
  const days = window.length
  const kcalP = protein * 4
  const kcalC = carbs * 4
  const kcalF = fat * 9
  const kcalTotal = kcalP + kcalC + kcalF
  return {
    avgProtein: Math.round(protein / days),
    avgCarbs: Math.round(carbs / days),
    avgFat: Math.round(fat / days),
    shares:
      kcalTotal > 0
        ? {
            protein: Math.round((kcalP / kcalTotal) * 100),
            carbs: Math.round((kcalC / kcalTotal) * 100),
            fat: Math.round((kcalF / kcalTotal) * 100),
          }
        : null,
    loggedDays: days,
  }
}

export interface BucketStat {
  label: string
  /** Average kcal contributed per logged day. */
  kcal: number
}

export interface MealPatternsData {
  buckets: BucketStat[]
  loggedDays: number
}

/** Average kcal per logged day by time-of-day bucket, over the last `n` days. */
export function mealPatterns(logs: DayLog[], n = 30): MealPatternsData {
  const window = logsInWindow(logs, n)
  const sums = { morning: 0, afternoon: 0, evening: 0 }
  for (const day of window) {
    for (const meal of day.meals) {
      const hour = new Date(meal.timestamp).getHours()
      const bucket = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'
      sums[bucket] += mealTotals(meal).calories
    }
  }
  const days = window.length
  const avg = (v: number) => (days > 0 ? Math.round(v / days) : 0)
  return {
    buckets: [
      { label: 'Morning', kcal: avg(sums.morning) },
      { label: 'Afternoon', kcal: avg(sums.afternoon) },
      { label: 'Evening', kcal: avg(sums.evening) },
    ],
    loggedDays: days,
  }
}

// ---------------------------------------------------------------------------
// Canned data for the locked (non-premium) ghost previews — deliberately fake
// so no real user aggregates leak through the paywall blur.
// ---------------------------------------------------------------------------

export const FAKE_TREND: number[] = [
  1980, 2140, 2050, 2310, 2190, 1870, 2260, 2080, 2420, 2150, 1990, 2230,
  2360, 2040, 2180, 2290, 1930, 2110, 2250, 2380, 2060, 2170, 1900, 2320,
  2210, 2090, 2270, 2150, 2010, 2190,
]

export const FAKE_MACROS: MacroBalanceData = {
  avgProtein: 128,
  avgCarbs: 214,
  avgFat: 72,
  shares: { protein: 26, carbs: 43, fat: 31 },
  loggedDays: 26,
}

export const FAKE_PATTERNS: MealPatternsData = {
  buckets: [
    { label: 'Morning', kcal: 520 },
    { label: 'Afternoon', kcal: 740 },
    { label: 'Evening', kcal: 880 },
  ],
  loggedDays: 26,
}
