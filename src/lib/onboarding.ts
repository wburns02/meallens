/**
 * First-run onboarding flag. Stored as `meallens.onboarded = '1'` once the
 * welcome screens are finished or skipped. Storage can be blocked (private
 * mode, quota, sandboxed WebView), so both helpers swallow errors: a blocked
 * write just means the welcome shows again next launch.
 */

const STORAGE_KEY = 'meallens.onboarded'

/** True only when the flag is stored. Missing key or blocked storage reads as false. */
export function hasOnboarded(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

/** Record that onboarding is done. Never throws. */
export function markOnboarded(): void {
  try {
    localStorage.setItem(STORAGE_KEY, '1')
  } catch {
    // Storage unavailable: the caller still dismisses for this session.
  }
}
