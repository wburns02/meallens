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

  test('aria: first DayCard toggle exposes aria-expanded and a kcal name', async ({ page }) => {
    await seed(page, '/history')

    const toggle = page.locator('button[aria-expanded]').first()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    // Accessible name carries the date, the total kcal and the goal status as text.
    await expect(toggle).toHaveAccessibleName(/Today/)
    await expect(toggle).toHaveAccessibleName(/kcal/)
    await expect(toggle).toHaveAccessibleName(/over goal|under goal/i)

    // 44 px minimum touch target.
    const box = await toggle.boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
  })

  test('label: every macro bar has a non-empty aria-label', async ({ page }) => {
    await seed(page, '/history')

    const bars = page.locator('[role="img"]')
    const count = await bars.count()
    expect(count, 'macro bars rendered').toBeGreaterThan(0)

    for (let i = 0; i < count; i += 1) {
      const label = (await bars.nth(i).getAttribute('aria-label')) ?? ''
      expect(label.trim(), `macro bar ${i} aria-label`).toMatch(/^Protein \d+ grams?, carbs \d+ grams?, fat \d+ grams?$/)
    }
  })
})
