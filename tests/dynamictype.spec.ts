import { expect, seed, test } from './helpers'

/**
 * Chromium cannot emulate iOS Dynamic Type, so this simulates the effect: the
 * root font grows past the cap (as `-apple-system-body` does at accessibility
 * sizes), then the app's own guard runs on the next resize.
 */
test.describe('dynamic type guard', () => {
  test('a huge root font is capped at 24px on resize', async ({ page }) => {
    await seed(page, '/')
    await page.addStyleTag({ content: 'html { font-size: 40px !important }' })
    await page.evaluate(() => window.dispatchEvent(new Event('resize')))
    // The guard sets an inline size; !important author CSS would still win,
    // so assert on the inline style the guard wrote.
    const inline = await page.evaluate(() => document.documentElement.style.fontSize)
    expect(inline).toBe('24px')
  })

  test('the default root font is left alone', async ({ page }) => {
    await seed(page, '/')
    await page.evaluate(() => window.dispatchEvent(new Event('resize')))
    const inline = await page.evaluate(() => document.documentElement.style.fontSize)
    expect(inline).toBe('')
  })
})
