/** Dev only (tree-shaken from builds): ?crash=render throws, to prove the boundary. */
export function CrashProbe() {
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('crash') === 'render') {
    throw new Error('crash probe')
  }
  return null
}
