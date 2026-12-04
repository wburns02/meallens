import { PORTION_STEPS } from './portion'

/**
 * localStorage key for the per-food portion memory. Separate from `meallens.v1`
 * so the meal data shape never changes.
 */
const STORAGE_KEY = 'meallens.portions'

/** Normalized food name → portion step the user last logged for it. */
type PortionMap = Record<string, number>

/** "Jasmine rice " and "jasmine rice" are the same food. */
function keyFor(name: string): string {
  return name.trim().toLowerCase()
}

function isStep(value: unknown): value is number {
  return typeof value === 'number' && PORTION_STEPS.includes(value)
}

/** The stored map, or an empty one when storage is blocked, empty, or corrupt. Never throws. */
function readMap(): PortionMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {}
    }
    return parsed as PortionMap
  } catch {
    return {}
  }
}

/** The portion step remembered for this food, or null when there is none. */
export function recallPortion(name: string): number | null {
  const map = readMap()
  const key = keyFor(name)
  if (!Object.hasOwn(map, key)) return null
  const value = map[key]
  return isStep(value) ? value : null
}

/**
 * Remember the portion step logged for this food. Portions outside
 * PORTION_STEPS are ignored. If storage is blocked or full, the portion is
 * simply not remembered.
 */
export function rememberPortion(name: string, portion: number): void {
  if (!isStep(portion)) return
  const key = keyFor(name)
  if (!key) return
  try {
    const map = readMap()
    map[key] = portion
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    // Storage blocked or full: the portion is not remembered.
  }
}

/** Forget every remembered portion. Clear all data calls this. */
export function clearPortionMemory(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked: there is nothing to clear.
  }
}
