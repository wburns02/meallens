/**
 * Appearance choice: follow the system, or force light or dark. The choice is
 * persisted in localStorage and written to `<html data-theme>`, which the
 * dark/light overrides in src/index.css key off. `system` removes the attribute.
 */

export type ThemeChoice = 'system' | 'light' | 'dark'

const STORAGE_KEY = 'meallens.theme'
const CHOICES: readonly ThemeChoice[] = ['system', 'light', 'dark']

function isThemeChoice(value: unknown): value is ThemeChoice {
  return typeof value === 'string' && (CHOICES as readonly string[]).includes(value)
}

/** The stored choice. Missing, unreadable or invalid values read as `system`. */
export function getThemeChoice(): ThemeChoice {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return isThemeChoice(raw) ? raw : 'system'
  } catch {
    return 'system'
  }
}

function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement
  if (choice === 'system') {
    delete root.dataset.theme
  } else {
    root.dataset.theme = choice
  }
}

/** Persist the choice, then apply it. Takes effect immediately. */
export function setThemeChoice(choice: ThemeChoice): void {
  try {
    localStorage.setItem(STORAGE_KEY, choice)
  } catch {
    // Storage unavailable (private mode, quota): still apply for this session.
  }
  applyTheme(choice)
}

/** Apply the stored choice. Call once, before the first render. */
export function applyStoredTheme(): void {
  applyTheme(getThemeChoice())
}
