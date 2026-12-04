import { expect, seed, test } from './helpers'

/**
 * Dynamic Type check. At a 150 percent root font size every tab route must
 * still fit the viewport: no sideways scroll on the document, and no visible
 * element in <main> (or the tab bar) that clips its own content.
 */
const ROUTES = ['/', '/history', '/insights', '/settings'] as const

test.describe('type scale at 150 percent root', () => {
  for (const route of ROUTES) {
    test(`${route} has no horizontal overflow`, async ({ page }) => {
      await seed(page, route)
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '150%'
      })

      const root = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }))
      expect(root.scrollWidth, 'document scrollWidth vs viewport').toBeLessThanOrEqual(
        root.innerWidth,
      )

      const overflowing = await page.evaluate(() => {
        const isVisible = (el: HTMLElement) =>
          el.getClientRects().length > 0 &&
          getComputedStyle(el).visibility !== 'hidden'

        const describe = (el: HTMLElement) => {
          const cls = el.className && typeof el.className === 'string'
            ? `.${el.className.trim().split(/\s+/).slice(0, 3).join('.')}`
            : ''
          const text = (el.textContent ?? '').trim().slice(0, 40)
          return `${el.tagName.toLowerCase()}${cls} scroll=${el.scrollWidth} client=${el.clientWidth} "${text}"`
        }

        const scopes = [...document.querySelectorAll<HTMLElement>('main, nav')]
        const found: string[] = []
        for (const scope of scopes) {
          for (const el of scope.querySelectorAll<HTMLElement>('*')) {
            if (!(el instanceof HTMLElement)) continue
            if (!isVisible(el)) continue
            if (el.scrollWidth > el.clientWidth + 1) found.push(describe(el))
          }
        }
        return found
      })

      expect(overflowing, 'elements that overflow at 150 percent').toEqual([])
    })
  }
})
