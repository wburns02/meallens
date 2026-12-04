import { expect, makeJpeg, test } from './helpers'

/** The big "consumed" number on the Today hero. */
const hero = (page: import('@playwright/test').Page) =>
  page.getByTestId('calorie-hero')

test.describe('today', () => {
  test('shows the empty state when unseeded', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Nothing logged yet today')).toBeVisible()
    await expect(hero(page)).toHaveText('0')
    // Macro rings expose one named image each (default protein goal is 140 g).
    await expect(
      page.getByRole('img', { name: 'Protein 0 of 140 grams' }),
    ).toBeVisible()
  })

  test('full flow: analyze photo, edit kcal, log, then delete', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    // Feed the library input (the one without capture).
    await page.locator('input[type=file]:not([capture])').setInputFiles({
      name: 'meal.jpg',
      mimeType: 'image/jpeg',
      buffer: makeJpeg(),
    })

    const sheet = page.getByRole('dialog', { name: 'Analyze meal photo' })
    await expect(sheet).toBeVisible()
    // Mock analyzer holds the analyzing phase for ~700ms.
    await expect(sheet.getByText(/Analyzing/)).toBeVisible()

    // Results: editable rows appear once analysis resolves.
    await expect(sheet.getByText('Detected items')).toBeVisible({ timeout: 5000 })
    const nameInputs = sheet.getByLabel('Item name')
    const kcalInputs = sheet.getByLabel('Calories')
    expect(await nameInputs.count()).toBeGreaterThanOrEqual(2)
    expect(await kcalInputs.count()).toBeGreaterThanOrEqual(2)

    await kcalInputs.first().fill('333')

    await sheet.getByRole('button', { name: 'Log meal' }).click()
    await expect(page.getByRole('status')).toContainText('Meal logged')
    await expect(sheet).toBeHidden()

    // Hero is no longer 0.
    await expect(hero(page)).not.toHaveText('0')

    // Persisted: exactly one meal today, first item edited to 333, photo kept.
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const raw = localStorage.getItem('meallens.v1')
          if (!raw) return null
          const state = JSON.parse(raw) as {
            logs: { date: string; meals: { items: { calories: number }[]; photoDataUrl?: string }[] }[]
          }
          const meals = state.logs.flatMap((l) => l.meals)
          return {
            count: meals.length,
            firstKcal: meals[0]?.items[0]?.calories ?? null,
            hasPhoto: Boolean(meals[0]?.photoDataUrl),
          }
        }),
      )
      .toEqual({ count: 1, firstKcal: 333, hasPhoto: true })

    // Delete with 2-tap confirm.
    await page.getByRole('button', { name: 'Delete meal' }).click()
    await page.getByRole('button', { name: 'Confirm delete meal' }).click()
    await expect(page.getByText('Nothing logged yet today')).toBeVisible()
    await expect(hero(page)).toHaveText('0')
  })
})
