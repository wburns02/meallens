/**
 * Crash breadcrumbs. Keeps the last few uncaught errors in localStorage so the
 * recovery screen (and the next launch) can show what went wrong on a phone
 * where we have no console. Never throws.
 */
const KEY = 'meallens.crashlog'
const MAX = 5
const PHOTO_FLAG = 'meallens.photo-inflight'

export interface CrashEntry {
  at: number
  kind: string
  message: string
}

export function readCrashLog(): CrashEntry[] {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? (parsed as CrashEntry[]) : []
  } catch {
    return []
  }
}

export function recordCrash(kind: string, err: unknown): void {
  try {
    const message =
      err instanceof Error
        ? `${err.name}: ${err.message}`.slice(0, 300)
        : String(err).slice(0, 300)
    const next = [...readCrashLog(), { at: Date.now(), kind, message }].slice(-MAX)
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Storage full or unavailable: nothing else to do.
  }
}

/**
 * Mark a photo as being processed. If the iOS web process is killed for
 * memory mid-photo, Capacitor reloads the page and the flag survives in
 * sessionStorage, so the next boot can say what happened.
 */
export function markPhotoInFlight(on: boolean): void {
  try {
    if (on) sessionStorage.setItem(PHOTO_FLAG, String(Date.now()))
    else sessionStorage.removeItem(PHOTO_FLAG)
  } catch {
    /* ignore */
  }
}

/** True once per reload that interrupted a photo. Clears the flag. */
export function consumeInterruptedPhoto(): boolean {
  try {
    const v = sessionStorage.getItem(PHOTO_FLAG)
    if (v === null) return false
    sessionStorage.removeItem(PHOTO_FLAG)
    recordCrash('reload', new Error('app reloaded while a photo was being read'))
    return true
  } catch {
    return false
  }
}

export function installCrashLog(): void {
  window.addEventListener('error', (e) => recordCrash('error', e.error ?? e.message))
  window.addEventListener('unhandledrejection', (e) => recordCrash('promise', e.reason))
}
