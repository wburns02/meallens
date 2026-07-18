import { expect, premium, seed, test } from './helpers'

test.describe('history', () => {
  test('seeded free user: cards newest-first, 2 locked, accordion, upgrade', async ({ page }) => {
    await seed(page, '/history')

    // 9 seeded days: 7 free (expandable) + 2 locked beyond the 7-day window.
    await expect(page.getByText(/9 days ·/)).toBeVisible()
    await expect(page.locator('button[aria-expanded]')).toHaveCount(7)
    await expect(page.getByText('Unlock your full history')).toHaveCount(2)

    // Newest first: the first expandable card is Today.
    const dayButtons = page.locator('button[aria-expanded]')
    await expect(dayButtons.first()).toContainText('Today')

    // Accordion: expand Today → meal rows become visible.
    await expect(dayButtons.first()).toHaveAttribute('aria-expanded', 'false')
    await dayButtons.first().click()
    await expect(dayButtons.first()).toHaveAttribute('aria-expanded', 'true')
    await expect(
      page.getByText('Rolled oats, Blueberries, Almond butter').first(),
    ).toBeVisible()

    // Collapse again hides the rows.
    await dayButtons.first().click()
    await expect(dayButtons.first()).toHaveAttribute('aria-expanded', 'false')

    // Locked card's Upgrade CTA lands on the paywall.
    await page.getByRole('link', { name: 'Upgrade' }).first().click()
    await expect(page).toHaveURL(/\/paywall$/)
  })

  test('premium user: all 9 days unlocked', async ({ page }) => {
    await premium(page)
    await seed(page, '/history')

    await expect(page.locator('button[aria-expanded]')).toHaveCount(9)
    await expect(page.getByText('Unlock your full history')).toHaveCount(0)
    await expect(page.getByText('Premium · full history unlocked')).toBeVisible()
  })
})
