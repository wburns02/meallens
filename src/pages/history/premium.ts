/**
 * Local premium check for the History page.
 * Deliberately NOT imported from a shared premium lib (owned by another
 * builder) — read straight from localStorage on every render.
 */
export const isPremium = (): boolean =>
  localStorage.getItem('meallens.premium') === 'true'
