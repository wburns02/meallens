import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'

/**
 * Best-effort haptic feedback for the iOS shell.
 *
 * On the web (Vite dev, Playwright, any browser) every call is a silent
 * no-op. Users with Reduce Motion enabled get no haptics either. Haptics are
 * decoration: a failed or rejected plugin call must never break the tap or
 * action that triggered it, so errors are swallowed.
 */

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

function reducedMotion(): boolean {
  try {
    return window.matchMedia(REDUCED_MOTION_QUERY).matches
  } catch {
    return false
  }
}

function fire(send: () => Promise<void>): void {
  if (!Capacitor.isNativePlatform()) return
  if (reducedMotion()) return
  try {
    send().catch(() => {})
  } catch {
    // Synchronous plugin failure: haptics are optional, so ignore it.
  }
}

/** Light impact for tab taps and other small selections. */
export function hapticTap(): void {
  fire(() => Haptics.impact({ style: ImpactStyle.Light }))
}

/** Success notification, e.g. a meal was saved. */
export function hapticSuccess(): void {
  fire(() => Haptics.notification({ type: NotificationType.Success }))
}

/** Warning notification, e.g. an action needs attention. */
export function hapticWarning(): void {
  fire(() => Haptics.notification({ type: NotificationType.Warning }))
}
