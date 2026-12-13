import { isAndroid } from './platform'

/**
 * Hardware back button on Android.
 *
 * The native back press is turned into a window CustomEvent (BACK_EVENT) so
 * the React tree can decide what "back" means. A component that owns
 * dismissable UI (e.g. the analyze sheet) pushes a handler; the app shell
 * listens for the event and either runs the top handler, walks history, or
 * leaves the event unhandled — in which case the app exits.
 */

export const BACK_EVENT = 'meallens:back'

/** Handlers in push order; the last one is the innermost open surface. */
const stack: Array<() => void> = []

/**
 * Register a back handler. Returns an unregister function that removes exactly
 * this registration, even if the same function was pushed more than once.
 */
export function pushBackHandler(fn: () => void): () => void {
  // A fresh wrapper per push gives each registration a unique identity.
  const entry = () => fn()
  stack.push(entry)
  return () => {
    const i = stack.lastIndexOf(entry)
    if (i !== -1) stack.splice(i, 1)
  }
}

/** The innermost registered handler, if any. */
export function peekBackHandler(): (() => void) | undefined {
  return stack[stack.length - 1]
}

let installed = false

/**
 * Wire the native back button into BACK_EVENT. No-op off Android. If no
 * listener marks the event handled, the app exits (the standard Android
 * behaviour once there is nothing left to go back to).
 *
 * @capacitor/app is loaded lazily, and only on Android. Importing it pulls in
 * @capacitor/core, which overwrites window.Capacitor. Web and iOS never load
 * it, so their global (and the native analyzer plugin lookup) is untouched.
 */
export function installAndroidBack(): void {
  if (installed || !isAndroid()) return
  installed = true
  import('@capacitor/app')
    .then(({ App }) =>
      App.addListener('backButton', () => {
        const ev = new CustomEvent(BACK_EVENT, { detail: { handled: false } })
        window.dispatchEvent(ev)
        if (!ev.detail.handled) void App.exitApp()
      }),
    )
    .catch((err: unknown) => {
      installed = false
      console.error('android back wiring failed', err)
    })
}
