import { test as base, expect, type Page } from '@playwright/test'

/** Console noise that is not a product bug. */
const IGNORED_ERRORS = /favicon|ResizeObserver|React DevTools/

/**
 * Base test with a console-error collector: any console.error or uncaught
 * page error (outside the known-noise allowlist) fails the test at teardown.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !IGNORED_ERRORS.test(msg.text())) {
        errors.push(`[console.error] ${msg.text()}`)
      }
    })
    page.on('pageerror', (err) => {
      if (!IGNORED_ERRORS.test(err.message)) {
        errors.push(`[pageerror] ${err.message}`)
      }
    })
    // Playwright's fixture `use`, not a React hook.
    // oxlint-disable-next-line react/rules-of-hooks
    await use(page)
    expect(errors, `Unexpected console errors:\n${errors.join('\n')}`).toEqual([])
  },
})

export { expect }

/**
 * Navigate to a route with ?seed=demo (9 deterministic demo days written to
 * localStorage `meallens.v1`), then wait for the app to paint.
 */
export async function seed(page: Page, route = '/'): Promise<void> {
  const sep = route.includes('?') ? '&' : '?'
  await page.goto(`${route}${sep}seed=demo`, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main')).not.toBeEmpty()
  await page.waitForTimeout(150) // let the store's persist effect settle
}

/**
 * Grant the premium entitlement. Call BEFORE goto/seed — it registers an init
 * script so `meallens.premium` is set before the app boots. Also applies to
 * the current document when one is already loaded.
 */
export async function premium(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('meallens.premium', 'true')
  })
  if (/^https?:/.test(page.url())) {
    await page.evaluate(() => localStorage.setItem('meallens.premium', 'true'))
  }
}

/** Tiny valid 1x1 JPEG (white pixel). Deterministic bytes → deterministic mock analysis. */
const TINY_JPEG_BASE64 =
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRof' +
  'Hh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwh' +
  'MjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAAR' +
  'CAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAA' +
  'AgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkK' +
  'FhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWG' +
  'h4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl' +
  '5ufo6erx8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigD//2Q=='

/** Buffer of a tiny valid JPEG, suitable for setInputFiles. */
export function makeJpeg(): Buffer {
  return Buffer.from(TINY_JPEG_BASE64, 'base64')
}
