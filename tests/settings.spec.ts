import type { Page } from '@playwright/test'
import { expect, seed, test } from './helpers'

/** The Analysis card: the section whose heading is "Analysis". */
function analysisCard(page: Page) {
  return page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Analysis', exact: true }) })
}

test.describe('settings', () => {
  test('calorie goal stepper updates storage and survives reload', async ({ page }) => {
    await page.goto('/settings', { waitUntil: 'domcontentloaded' })

    await page.getByRole('button', { name: 'Increase calories goal' }).click()
    await expect(page.getByText('2250')).toBeVisible()
    await expect
      .poll(() =>
        page.evaluate(() => {
          const raw = localStorage.getItem('meallens.v1')
          return raw
            ? (JSON.parse(raw) as { goals?: { calories?: number } }).goals?.calories
            : null
        }),
      )
      .toBe(2250)

    // Reload WITHOUT the seed param — the goal must persist.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByText('2250')).toBeVisible()
  })

  test('export while free routes to the paywall', async ({ page }) => {
    await page.goto('/settings', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /Export data/ }).click()
    await expect(page).toHaveURL(/\/paywall$/)
  })

  test('clear all data needs 2 taps and zeroes Today', async ({ page }) => {
    await seed(page, '/settings')

    await page.getByRole('button', { name: 'Clear all data' }).click()
    await page.getByRole('button', { name: /Tap again to confirm/ }).click()
    await expect(page.getByText('All data cleared')).toBeVisible()

    // Client-side hop to Today (no reload, no seed): hero is back to 0.
    await page.locator('nav').getByRole('link', { name: 'Today' }).click()
    await expect(page.getByTestId('calorie-hero')).toHaveText('0')
    await expect(page.getByText('Nothing logged yet today')).toBeVisible()
  })

  test('analysis card hides 3090 and Tailscale jargon until Technical details opens', async ({
    page,
  }) => {
    await page.goto('/settings', { waitUntil: 'domcontentloaded' })
    const card = analysisCard(page)
    await expect(card.getByText('Photos are read on your iPhone first')).toBeVisible()
    // Playwright tests pin VITE_ANALYZER_URL empty, so the mock analyzer is active.
    await expect(card.getByText('Active: Demo model')).toBeVisible()

    // Closed by default: the jargon is not in the card's visible text.
    const closedDetails = card.locator('details')
    await expect(closedDetails).toHaveJSProperty('open', false)
    expect(await card.innerText()).not.toMatch(/3090|Tailscale/)

    await card.locator('summary', { hasText: 'Technical details' }).click()
    await expect(closedDetails).toHaveJSProperty('open', true)
    await expect(card.getByText('Tries', { exact: true })).toBeVisible()
    const openText = await card.innerText()
    expect(openText).toContain('3090')
    expect(openText).toContain('Tailscale')
  })

  test('About card has no Rate MealLens button', async ({ page }) => {
    await page.goto('/settings', { waitUntil: 'domcontentloaded' })
    // Wait for the About card to paint so the absence check cannot pass early.
    await expect(
      page.getByText('Made for iPhone. Your meals stay on this device.'),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Rate MealLens' })).toHaveCount(0)
    await expect(page.getByText('Rate MealLens', { exact: true })).toHaveCount(0)
  })

  test('settings controls in main are at least 44 px tall', async ({ page }) => {
    await page.goto('/settings', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()

    // `summary` is the Technical details disclosure control, so it is checked too.
    const controls = page.locator('main').locator('button, a, summary')
    const count = await controls.count()
    expect(count).toBeGreaterThan(0)

    const undersized: string[] = []
    for (let i = 0; i < count; i++) {
      const control = controls.nth(i)
      const box = await control.boundingBox()
      if (!box || box.width === 0 || box.height === 0) continue
      if (box.height < 44) {
        const label = (await control.innerText().catch(() => '')).trim().slice(0, 40)
        undersized.push(`"${label}" is ${box.height.toFixed(1)} px tall`)
      }
    }
    expect(undersized, 'controls shorter than 44 px').toEqual([])
  })
})
