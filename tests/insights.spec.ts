import { expect, seed, test } from './helpers'

test.describe('insights', () => {
  test('seeded free user: week bars, stat tiles, locked sections', async ({ page }) => {
    await seed(page, '/insights')

    // Free tier: last-7-days bar chart + stat tiles.
    await expect(page.getByRole('img', { name: /Calories per day/ })).toBeVisible()
    await expect(page.getByText('7 of 7')).toBeVisible()

    // Locked premium sections with the hero pitch.
    await expect(page.getByText('See your month, not your week')).toBeVisible()
    await page.getByRole('button', { name: 'See what Premium adds' }).click()
    await expect(page).toHaveURL(/\/paywall$/)
  })

  test('label: week chart has a role img label that summarizes calories', async ({ page }) => {
    await seed(page, '/insights')

    const chart = page.getByRole('img', { name: /Calories/ })
    await expect(chart).toHaveCount(1)
    // Starts with the day list ("Mon 1850, ...") and ends with the goal.
    await expect(chart).toHaveAccessibleName(/^Calories per day for the last 7 days: [A-Z][a-z]{2} /)
    await expect(chart).toHaveAccessibleName(/Goal \d[\d,]* kcal\.$/)
  })

  test('Premium: locked card button reads See what Premium adds at 44 px when free', async ({ page }) => {
    await seed(page, '/insights')

    const cta = page.getByRole('button', { name: 'See what Premium adds', exact: true })
    await expect(cta).toBeVisible()
    const box = await cta.boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)

    await cta.click()
    await expect(page).toHaveURL(/\/paywall$/)
  })

  test('paywall free state: price and restore with no purchase', async ({ page }) => {
    await page.goto('/paywall', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('$34.99')).toBeVisible()
    await page.getByRole('button', { name: 'Restore purchase' }).click()
    await expect(page.getByText('No previous purchase found.')).toBeVisible()
  })

  test('Start Premium unlocks insights and flips the paywall state', async ({ page }) => {
    await seed(page, '/insights')

    await page.getByRole('button', { name: 'See what Premium adds' }).click()
    await expect(page).toHaveURL(/\/paywall$/)

    await page.getByRole('button', { name: 'Start Premium' }).click()
    // Activation redirects back to insights after a short beat.
    await page.waitForURL(/\/insights$/, { timeout: 5000 })

    // Locked overlays are gone; premium sections render for real.
    await expect(page.getByText('See your month, not your week')).toHaveCount(0)
    await expect(page.getByText('30-day trend')).toBeVisible()
    await expect(page.getByText('Macro balance')).toBeVisible()

    // Paywall now shows the entitled state.
    await page.goto('/paywall', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText("You're Premium")).toBeVisible()
    await expect(page.getByRole('button', { name: 'Start Premium' })).toHaveCount(0)
  })
})
