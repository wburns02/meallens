import { expect, seed, test } from './helpers'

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
    await expect(page.locator('p[class*="text-[64px]"]')).toHaveText('0')
    await expect(page.getByText('Nothing logged yet today')).toBeVisible()
  })
})
