/**
 * Which shell the web layer is running in. Capacitor injects a global with
 * getPlatform() on native builds; a plain browser has no such global and
 * reports 'web'. Read at call time (not import time) so tests can install the
 * global with an init script before the app boots.
 *
 * Deliberately does not import @capacitor/core.
 */
export type AppPlatform = 'ios' | 'android' | 'web'

export function appPlatform(): AppPlatform {
  const platform = (
    window as { Capacitor?: { getPlatform?: () => string } }
  ).Capacitor?.getPlatform?.()
  return platform === 'ios' || platform === 'android' ? platform : 'web'
}

export function isAndroid(): boolean {
  return appPlatform() === 'android'
}
