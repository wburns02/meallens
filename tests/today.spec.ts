import type { Page } from '@playwright/test'
import { expect, makeJpeg, test } from './helpers'

/** The big "consumed" number on the Today hero. */
const hero = (page: Page) => page.getByTestId('calorie-hero')

const sheetFor = (page: Page) =>
  page.getByRole('dialog', { name: 'Analyze meal photo' })

/** Feed the library input (the one without capture) with the tiny JPEG. */
async function pickPhoto(page: Page) {
  await page.locator('input[type=file]:not([capture])').setInputFiles({
    name: 'meal.jpg',
    mimeType: 'image/jpeg',
    buffer: makeJpeg(),
  })
}

/** Open the sheet on a fresh Today page and wait for the detected items. */
async function openReadySheet(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await pickPhoto(page)
  const sheet = sheetFor(page)
  await expect(sheet.getByText('Detected items')).toBeVisible({ timeout: 5000 })
  return sheet
}

/** Footer total in kcal, read from the sheet. */
async function sheetTotal(sheet: ReturnType<typeof sheetFor>): Promise<number> {
  const text = (await sheet.getByTestId('sheet-total').textContent()) ?? ''
  return Number.parseInt(text.replace(/\D/g, ''), 10)
}

/** Name of the first detected item (the mock analyzer is deterministic per photo). */
async function firstItemName(sheet: ReturnType<typeof sheetFor>): Promise<string> {
  return sheet.getByLabel('Item name').first().inputValue()
}

/**
 * Force the analyzer to fail. The app has no test switch, so this stubs the one
 * input the mock analyzer reads: MockAnalyzer hashes the photo with
 * Blob.arrayBuffer(). While window.__mlFailAnalyze is true that call rejects.
 */
async function forceAnalyzerFailure(page: Page) {
  await page.addInitScript(() => {
    const original = Blob.prototype.arrayBuffer
    Blob.prototype.arrayBuffer = function (this: Blob) {
      if ((window as unknown as { __mlFailAnalyze?: boolean }).__mlFailAnalyze) {
        return Promise.reject(new Error('forced analyzer failure'))
      }
      return original.call(this)
    }
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => {
    ;(window as unknown as { __mlFailAnalyze?: boolean }).__mlFailAnalyze = true
  })
}

/**
 * Write one provisional meal for today into localStorage before the app boots.
 * The date key and timestamp are built in the page so they match the browser's
 * local day, which is what the store's todayLog reads.
 */
async function seedProvisionalMeal(page: Page) {
  await page.addInitScript(() => {
    const now = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    const state = {
      logs: [
        {
          date,
          meals: [
            {
              id: 'seed-provisional',
              timestamp: now.getTime(),
              items: [
                {
                  id: 'seed-fi-1',
                  name: 'Lentil soup',
                  emoji: '🥣',
                  calories: 240,
                  protein: 14,
                  carbs: 32,
                  fat: 6,
                  confidence: 0.6,
                },
              ],
              provisional: true,
            },
          ],
        },
      ],
      goals: { calories: 2200, protein: 140, carbs: 220, fat: 75 },
    }
    localStorage.setItem('meallens.v1', JSON.stringify(state))
  })
}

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
    await pickPhoto(page)

    const sheet = sheetFor(page)
    await expect(sheet).toBeVisible()
    // Mock analyzer holds the loading phase for ~700ms.
    await expect(sheet.getByText('Looking at your plate')).toBeVisible()

    // Results: editable rows appear once analysis resolves.
    await expect(sheet.getByText('Detected items')).toBeVisible({ timeout: 5000 })
    await expect(
      sheet.getByText(/Looks right|Worth a check|Best guess/).first(),
    ).toBeVisible()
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
    // Typing over kcal clears the first item's portion; the untouched second
    // item keeps the default 1x; a confirmed meal is not provisional.
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const raw = localStorage.getItem('meallens.v1')
          if (!raw) return null
          const state = JSON.parse(raw) as {
            logs: {
              date: string
              meals: {
                items: { calories: number; portion?: number }[]
                photoDataUrl?: string
                provisional?: boolean
              }[]
            }[]
          }
          const meals = state.logs.flatMap((l) => l.meals)
          return {
            count: meals.length,
            firstKcal: meals[0]?.items[0]?.calories ?? null,
            hasPhoto: Boolean(meals[0]?.photoDataUrl),
            firstPortion: meals[0]?.items[0]?.portion ?? null,
            secondPortion: meals[0]?.items[1]?.portion ?? null,
            provisional: meals[0]?.provisional ?? null,
          }
        }),
      )
      .toEqual({
        count: 1,
        firstKcal: 333,
        hasPhoto: true,
        firstPortion: null,
        secondPortion: 1,
        provisional: null,
      })

    // Delete with 2-tap confirm.
    await page.getByRole('button', { name: 'Delete meal' }).click()
    await page.getByRole('button', { name: 'Confirm delete meal' }).click()
    await expect(page.getByText('Nothing logged yet today')).toBeVisible()
    await expect(hero(page)).toHaveText('0')
  })

  test('portion stepper doubles calories from the 1x value and rescales the total', async ({
    page,
  }) => {
    const sheet = await openReadySheet(page)
    const stepper = sheet.getByRole('group', {
      name: `Portion for ${await firstItemName(sheet)}`,
    })
    const step = (label: string) => stepper.getByRole('button', { name: label, exact: true })
    const kcal = sheet.getByLabel('Calories').first()

    // Starts at 1x: the analyzer value is shown and 1x is pressed.
    await expect(step('1×')).toHaveAttribute('aria-pressed', 'true')
    const base = Number(await kcal.inputValue())
    const baseTotal = await sheetTotal(sheet)
    expect(base).toBeGreaterThan(0)

    await step('2×').click()
    await expect(step('2×')).toHaveAttribute('aria-pressed', 'true')
    await expect(kcal).toHaveValue(String(base * 2))
    await expect.poll(() => sheetTotal(sheet)).toBe(baseTotal + base)

    // Repeated presses never compound.
    await step('2×').click()
    await expect(kcal).toHaveValue(String(base * 2))
    await expect.poll(() => sheetTotal(sheet)).toBe(baseTotal + base)

    await step('1×').click()
    await expect(kcal).toHaveValue(String(base))
    await expect.poll(() => sheetTotal(sheet)).toBe(baseTotal)
  })

  test('portion and footer controls measure at least 44 by 44 px', async ({ page }) => {
    const sheet = await openReadySheet(page)
    const stepper = sheet.getByRole('group', {
      name: `Portion for ${await firstItemName(sheet)}`,
    })
    await expect(stepper.getByRole('button')).toHaveCount(6)

    const controls = [
      ...(await stepper.getByRole('button').all()),
      sheet.getByRole('button', { name: 'Discard' }),
      sheet.getByRole('button', { name: 'Log meal' }),
      sheet.getByRole('button', { name: 'Save for later' }),
    ]
    for (const control of controls) {
      const box = await control.boundingBox()
      expect(box, 'control is laid out').not.toBeNull()
      expect(box!.width).toBeGreaterThanOrEqual(44)
      expect(box!.height).toBeGreaterThanOrEqual(44)
    }

    // Every other input and button in the sheet is also at least 44 px tall.
    for (const el of await sheet.locator('button, input').all()) {
      const box = await el.boundingBox()
      expect(box, 'sheet control is laid out').not.toBeNull()
      expect(box!.height).toBeGreaterThanOrEqual(44)
    }
  })

  test('Save for later stores a provisional meal that counts toward today', async ({
    page,
  }) => {
    const sheet = await openReadySheet(page)
    const expected = await sheetTotal(sheet)

    await sheet.getByRole('button', { name: 'Save for later' }).click()
    await expect(sheet).toBeHidden()
    await expect(page.getByRole('status')).toContainText('Meal logged')

    await expect
      .poll(async () =>
        page.evaluate(() => {
          const raw = localStorage.getItem('meallens.v1')
          if (!raw) return null
          const state = JSON.parse(raw) as {
            logs: { meals: { provisional?: boolean; items: { calories: number }[] }[] }[]
          }
          const meals = state.logs.flatMap((l) => l.meals)
          return {
            count: meals.length,
            provisional: meals[0]?.provisional ?? null,
            kcal: meals[0]?.items.reduce((sum, i) => sum + i.calories, 0) ?? null,
          }
        }),
      )
      .toEqual({ count: 1, provisional: true, kcal: expected })

    // The hero counts the provisional meal.
    await expect(hero(page)).not.toHaveText('0')
    await expect
      .poll(async () =>
        Number.parseInt(((await hero(page).textContent()) ?? '').replace(/\D/g, ''), 10),
      )
      .toBe(expected)
  })

  test('error state offers Try again and Enter by hand', async ({ page }) => {
    await forceAnalyzerFailure(page)
    await pickPhoto(page)

    const sheet = sheetFor(page)
    await expect(
      sheet.getByText(
        'We could not read this photo. You can try again or enter the meal by hand.',
      ),
    ).toBeVisible()
    await expect(sheet.getByRole('button', { name: 'Try again' })).toBeVisible()
    await expect(sheet.getByRole('button', { name: 'Enter by hand' })).toBeVisible()
    await expect(sheet).not.toContainText(/3090|Tailscale|iOS/)

    await sheet.getByRole('button', { name: 'Enter by hand' }).click()
    await expect(sheet.getByText('Your items')).toBeVisible()
    await expect(sheet.getByLabel('Item name')).toHaveCount(1)
    await expect(sheet.getByLabel('Item name')).toBeFocused()
  })

  test('Try again recovers once the analyzer answers', async ({ page }) => {
    await forceAnalyzerFailure(page)
    await pickPhoto(page)

    const sheet = sheetFor(page)
    await expect(sheet.getByRole('button', { name: 'Try again' })).toBeVisible()

    await page.evaluate(() => {
      ;(window as unknown as { __mlFailAnalyze?: boolean }).__mlFailAnalyze = false
    })
    await sheet.getByRole('button', { name: 'Try again' }).click()
    await expect(sheet.getByText('Detected items')).toBeVisible({ timeout: 5000 })
  })

  test('reduced motion: loading keeps the line and drops the scan animation', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await pickPhoto(page)

    const sheet = sheetFor(page)
    await expect(sheet.locator('[aria-live="polite"]')).toContainText(
      'Looking at your plate',
    )
    const animation = await sheet
      .locator('.ml-scan-bar')
      .evaluate((el) => getComputedStyle(el).animationName)
    expect(animation).toBe('none')
  })

  test('focus stays in the sheet and returns to the trigger on close', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const trigger = page.getByRole('button', { name: 'Add from library' })
    await trigger.focus()
    await pickPhoto(page)

    const sheet = sheetFor(page)
    await expect(sheet.getByText('Detected items')).toBeVisible({ timeout: 5000 })

    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press('Tab')
    }
    const inside = await page.evaluate(() =>
      Boolean(document.activeElement?.closest('[role="dialog"]')),
    )
    expect(inside).toBe(true)

    await sheet.getByRole('button', { name: 'Discard' }).click()
    await expect(sheet).toBeHidden()
    await expect(trigger).toBeFocused()
  })

  test('X and scrim close the sheet like Discard, logging nothing', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const sheet = sheetFor(page)

    await pickPhoto(page)
    await expect(sheet.getByText('Detected items')).toBeVisible({ timeout: 5000 })
    await sheet.getByRole('button', { name: 'Close' }).click()
    await expect(sheet).toBeHidden()

    await pickPhoto(page)
    await expect(sheet.getByText('Detected items')).toBeVisible({ timeout: 5000 })
    // The top of the screen is the scrim, above the bottom sheet.
    await page.mouse.click(20, 20)
    await expect(sheet).toBeHidden()

    await expect(page.getByText('Nothing logged yet today')).toBeVisible()
    await expect(hero(page)).toHaveText('0')
  })

  test('empty state shows the plate illustration and no bounce animation', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const plate = page.locator('img[src="/brand/empty-plate.webp"]')
    await expect(plate).toBeVisible()
    // Not just present: the asset must decode, or the empty state shows a broken image.
    await expect
      .poll(() => plate.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0)
    await expect(page.locator('.animate-bounce')).toHaveCount(0)
  })

  test('a provisional meal shows the Check me chip', async ({ page }) => {
    await seedProvisionalMeal(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Lentil soup')).toBeVisible()
    await expect(page.getByText('Check me', { exact: true })).toBeVisible()
    // The card keeps counting provisional meals in the hero total.
    await expect(hero(page)).toHaveText('240')
    await expect(
      page.getByRole('group', { name: 'Protein 14 grams, carbs 32 grams, fat 6 grams' }),
    ).toBeVisible()
  })

  test('delete button is at least 44 by 44 px and the streak pill at least 44 px tall', async ({
    page,
  }) => {
    await seedProvisionalMeal(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    const del = await page.getByRole('button', { name: 'Delete meal' }).boundingBox()
    expect(del, 'delete button is laid out').not.toBeNull()
    expect(del!.width).toBeGreaterThanOrEqual(44)
    expect(del!.height).toBeGreaterThanOrEqual(44)

    const pill = await page.getByText(/day streak|Start a streak/).boundingBox()
    expect(pill, 'streak pill is laid out').not.toBeNull()
    expect(pill!.height).toBeGreaterThanOrEqual(44)
  })

  test('a streak of 0 reads Start a streak', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Start a streak', { exact: true })).toBeVisible()
    await expect(page.getByText(/day streak/)).toHaveCount(0)
  })
})
