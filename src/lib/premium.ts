import { useSyncExternalStore } from 'react'

/**
 * Premium entitlement, persisted in localStorage.
 *
 * This is a stub for StoreKit: `activate()` stands in for a completed
 * purchase, `restore()` for `restorePurchases()`. Components subscribe via
 * `usePremium()` (useSyncExternalStore) so every consumer updates live —
 * including across tabs, via the native `storage` event.
 */

const STORAGE_KEY = 'meallens.premium'
const CHANGE_EVENT = 'meallens:premium-change'

export const PREMIUM_PRICE = { yearly: 34.99, currency: 'USD' } as const

/** Plain (non-reactive) read of the current entitlement. */
export function isPremium(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

function write(value: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, value ? 'true' : 'false')
  } catch {
    // storage unavailable (private mode) — subscribers still get the event,
    // the entitlement just won't survive a reload
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange)
  // Cross-tab updates: the storage event fires in *other* tabs on write.
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

function activate(): void {
  write(true)
}

function deactivate(): void {
  write(false)
}

/**
 * StoreKit-restore stub: re-reads the persisted entitlement and reports
 * whether a "purchase" was found. Notifies subscribers either way.
 */
function restore(): boolean {
  const premium = isPremium()
  window.dispatchEvent(new Event(CHANGE_EVENT))
  return premium
}

export interface PremiumApi {
  premium: boolean
  activate: () => void
  deactivate: () => void
  restore: () => boolean
}

export function usePremium(): PremiumApi {
  const premium = useSyncExternalStore(subscribe, isPremium, () => false)
  return { premium, activate, deactivate, restore }
}
