/**
 * Dynamic Type guard. On iOS, `font: -apple-system-body` on <html> scales every
 * rem with the user's text size. The accessibility sizes reach about 2.2x,
 * which breaks the tab bar and header. Cap the root at 24px (1.5x of the
 * 16px web default, the largest scale the layout is tested at in
 * tests/typescale.spec.ts) and keep following the user below that.
 */
export const ROOT_FONT_CAP_PX = 24

export function capRootFont(): void {
  try {
    const el = document.documentElement
    el.style.fontSize = ''
    const px = Number.parseFloat(getComputedStyle(el).fontSize)
    if (Number.isFinite(px) && px > ROOT_FONT_CAP_PX) {
      el.style.fontSize = `${ROOT_FONT_CAP_PX}px`
    }
  } catch {
    // Never block startup over a text-size nicety.
  }
}

export function installDynamicTypeGuard(): void {
  capRootFont()
  // iOS applies a new text size when the app returns to the foreground.
  window.addEventListener('resize', capRootFont)
  document.addEventListener('visibilitychange', capRootFont)
}
