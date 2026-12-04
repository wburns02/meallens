import type { Page } from '@playwright/test'
import { expect, makeJpeg, test } from './helpers'

const KEY = 'meallens.portions'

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

/** Name of the first detected item. */
async function firstItemName(sheet: ReturnType<typeof sheetFor>): Promise<string> {
  return sheet.getByLabel('Item name').first().inputValue()
}

/** The portion stepper for one named item. */
function stepperFor(sheet: ReturnType<typeof sheetFor>, name: string) {
  return sheet.getByRole('group', { name: `Portion for ${name}` })
}

/** One portion button in a stepper, by its visible label. */
function step(stepper: ReturnType<typeof stepperFor>, label: string) {
  return stepper.getByRole('button', { name: label, exact: true })
}

/** The stored portion memory, or null when the key is absent. */
async function storedPortions(page: Page): Promise<Record<string, number> | null> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as Record<string, number>) : null
  }, KEY)
}

/**
 * Pre-seed `meallens.portions` before the app boots. Writes only while the key
 * is absent, so later navigations in the same test keep whatever the app saved.
 */
async function seedPortions(page: Page, portions: Record<string, number>) {
  await page.addInitScript(
    ({ key, value }: { key: string; value: string }) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value)
    },
    { key: KEY, value: JSON.stringify(portions) },
  )
}

/**
 * The mock analyzer names items from a hash of the photo as the browser
 * re-encodes it, so the first item's name and kcal are read from the app.
 * Discards the sheet afterwards and leaves nothing logged.
 */
async function discoverFirstItem(page: Page): Promise<{ name: string; kcal: number }> {
  const sheet = await openReadySheet(page)
  const name = await firstItemName(sheet)
  const kcal = Number(await sheet.getByLabel('Calories').first().inputValue())
  await sheet.getByRole('button', { name: 'Discard' }).click()
  await expect(sheet).toBeHidden()
  return { name, kcal }
}

/** Normalized storage key, matching the contract: trimmed and lowercased. */
const keyOf = (name: string) => name.trim().toLowerCase()

test.describe('portion memory', () => {
  test('a remembered portion is preselected and labelled Your usual', async ({ page }) => {
    const { name, kcal } = await discoverFirstItem(page)
    await seedPortions(page, { [keyOf(name)]: 1.5 })

    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await pickPhoto(page)
    const sheet = sheetFor(page)
    await expect(sheet.getByText('Detected items')).toBeVisible({ timeout: 5000 })
    expect(await firstItemName(sheet)).toBe(name)

    const stepper = stepperFor(sheet, name)
    await expect(step(stepper, '1½')).toHaveAttribute('aria-pressed', 'true')
    await expect(step(stepper, '1×')).toHaveAttribute('aria-pressed', 'false')
    // The item starts scaled to 1.5x, not just highlighted.
    await expect(sheet.getByLabel('Calories').first()).toHaveValue(
      String(Math.round(kcal * 1.5)),
    )
    // Only the remembered item carries the caption.
    await expect(sheet.getByText('Your usual', { exact: true })).toHaveCount(1)
    await expect(sheet.getByText('Your usual', { exact: true })).toBeVisible()
  })

  for (const finish of ['Log meal', 'Save for later'] as const) {
    test(`${finish} remembers the portion, so the next scan of the same food uses it again`, async ({
      page,
    }) => {
      const sheet = await openReadySheet(page)
      const name = await firstItemName(sheet)
      await step(stepperFor(sheet, name), '2×').click()

      await sheet.getByRole('button', { name: finish }).click()
      await expect(sheet).toBeHidden()
      await expect
        .poll(() => storedPortions(page))
        .toMatchObject({ [keyOf(name)]: 2 })

      // Same photo, scanned again: the first item opens at 2x with the caption.
      await pickPhoto(page)
      const again = sheetFor(page)
      await expect(again.getByText('Detected items')).toBeVisible({ timeout: 5000 })
      expect(await firstItemName(again)).toBe(name)
      await expect(step(stepperFor(again, name), '2×')).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      // Scoped to the first item's row: the other items were logged at 1x and are remembered too.
      await expect(
        again.getByRole('listitem').first().getByText('Your usual', { exact: true }),
      ).toBeVisible()
    })
  }

  test('Clear all data also clears meallens.portions', async ({ page }) => {
    await seedPortions(page, { 'grilled chicken breast': 1.5 })
    await page.goto('/settings', { waitUntil: 'domcontentloaded' })
    expect(await storedPortions(page)).toEqual({ 'grilled chicken breast': 1.5 })

    await page.getByRole('button', { name: 'Clear all data' }).click()
    await page.getByRole('button', { name: /Tap again to confirm/ }).click()
    await expect(page.getByText('All data cleared')).toBeVisible()

    await expect.poll(() => storedPortions(page)).toBeNull()
  })
})
