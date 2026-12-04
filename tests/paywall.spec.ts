import { expect, premium, seed, test } from './helpers'

/** Analyzer internals must never reach paywall copy, in any casing. */
const JARGON = /3090|tailscale|apple intelligence/gi

test.describe('paywall', () => {
  test('jargon: visible text and accessible names carry no analyzer internals', async ({ page }) => {
    await page.goto('/paywall', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).not.toBeEmpty()

    const { text, names } = await page.evaluate(() => ({
      text: document.body.innerText,
      names: [...document.querySelectorAll('[aria-label], img[alt]')].map(
        (el) => el.getAttribute('aria-label') ?? el.getAttribute('alt') ?? '',
      ),
    }))
    const hits = [text, ...names].join('\n').match(JARGON) ?? []
    expect(hits, 'analyzer jargon found on paywall').toEqual([])
    await expect(
      page.getByText('Logging is unlimited and free. You review every item before it saves. Premium adds the deeper views.', { exact: true }),
    ).toBeVisible()
  })

  test('behavior: Start Premium stores the entitlement and returns to /insights', async ({ page }) => {
    await seed(page, '/paywall')

    await page.getByRole('button', { name: 'Start Premium', exact: true }).click()
    await page.waitForURL(/\/insights$/, { timeout: 5000 })

    const stored = await page.evaluate(() => localStorage.getItem('meallens.premium'))
    expect(stored).toBe('true')
  })

  test('touch targets: back button, Start Premium and Restore purchase are at least 44 px', async ({ page }) => {
    await page.goto('/paywall', { waitUntil: 'domcontentloaded' })

    const back = page.getByRole('button', { name: 'Go back', exact: true })
    const backBox = await back.boundingBox()
    expect(backBox?.width ?? 0, 'back button width').toBeGreaterThanOrEqual(44)
    expect(backBox?.height ?? 0, 'back button height').toBeGreaterThanOrEqual(44)

    for (const name of ['Start Premium', 'Restore purchase']) {
      const box = await page.getByRole('button', { name, exact: true }).boundingBox()
      expect(box?.height ?? 0, `${name} height`).toBeGreaterThanOrEqual(44)
    }
  })

  test('touch targets: deactivate link is at least 44 px when Premium', async ({ page }) => {
    await premium(page)
    await page.goto('/paywall', { waitUntil: 'domcontentloaded' })

    const deactivate = page.getByRole('button', { name: 'Deactivate (for testing)', exact: true })
    const box = await deactivate.boundingBox()
    expect(box?.height ?? 0, 'deactivate height').toBeGreaterThanOrEqual(44)
  })

  test('footnote: "Demo build. Purchase is simulated." is visible at 0.75rem or larger', async ({ page }) => {
    await page.goto('/paywall', { waitUntil: 'domcontentloaded' })

    const note = page.getByText('Demo build. Purchase is simulated.', { exact: true })
    await expect(note).toBeVisible()
    await expect(note).toHaveClass(/(^|\s)text-ink-dim(\s|$)/)
    const fontSize = await note.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
    expect(fontSize, 'footnote font size in px').toBeGreaterThanOrEqual(12)
  })

  test('table: feature marks are exposed as Included / Not included to assistive tech', async ({ page }) => {
    await page.goto('/paywall', { waitUntil: 'domcontentloaded' })

    const table = page.getByRole('table')
    await expect(table).toBeVisible()
    // Free column: 4 included, 5 not. Premium column: 9 included.
    // exact: the default substring match would count "Not included" as "Included" too.
    await expect(table.getByRole('img', { name: 'Included', exact: true })).toHaveCount(13)
    await expect(table.getByRole('img', { name: 'Not included', exact: true })).toHaveCount(5)
  })
})
