import type { Page } from '@playwright/test'
import { expect, test } from './helpers'

const DARK_BG = 'rgb(19, 17, 16)'
const LIGHT_BG = 'rgb(250, 246, 240)'

async function bodyBackground(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor)
}

test.describe('theme follows the system appearance', () => {
  test('dark system scheme gives the dark background', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    await expect(page.locator('html')).not.toHaveAttribute('data-theme')
    await expect.poll(() => bodyBackground(page)).toBe(DARK_BG)
  })

  test('light system scheme gives the light background', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    await expect(page.locator('html')).not.toHaveAttribute('data-theme')
    await expect.poll(() => bodyBackground(page)).toBe(LIGHT_BG)
  })
})

test.describe('theme Settings override', () => {
  test('Dark overrides a light system, System restores it, and the choice survives reload', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/settings', { waitUntil: 'domcontentloaded' })
    const html = page.locator('html')
    const group = page.getByRole('radiogroup', { name: 'Appearance' })
    const dark = group.getByRole('radio', { name: 'Dark', exact: true })
    const system = group.getByRole('radio', { name: 'System', exact: true })

    await dark.click()
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await expect.poll(() => bodyBackground(page)).toBe(DARK_BG)

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await expect(dark).toHaveAttribute('aria-checked', 'true')
    await expect.poll(() => bodyBackground(page)).toBe(DARK_BG)

    await system.click()
    await expect(html).not.toHaveAttribute('data-theme')
    await expect(system).toHaveAttribute('aria-checked', 'true')
    await expect.poll(() => bodyBackground(page)).toBe(LIGHT_BG)

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(html).not.toHaveAttribute('data-theme')
    await expect(system).toHaveAttribute('aria-checked', 'true')
  })

  test('Light overrides a dark system', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/settings', { waitUntil: 'domcontentloaded' })

    await page
      .getByRole('radiogroup', { name: 'Appearance' })
      .getByRole('radio', { name: 'Light', exact: true })
      .click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect.poll(() => bodyBackground(page)).toBe(LIGHT_BG)
  })

  test('arrow keys move and apply the selection', async ({ page }) => {
    await page.goto('/settings', { waitUntil: 'domcontentloaded' })
    const html = page.locator('html')
    const group = page.getByRole('radiogroup', { name: 'Appearance' })
    const light = group.getByRole('radio', { name: 'Light', exact: true })

    await group.getByRole('radio', { name: 'System', exact: true }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(html).toHaveAttribute('data-theme', 'light')
    await expect(light).toBeFocused()
    await expect(light).toHaveAttribute('aria-checked', 'true')

    await page.keyboard.press('ArrowLeft')
    await expect(html).not.toHaveAttribute('data-theme')
  })

  test('an unreadable stored value reads as System', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('meallens.theme', 'sepia'))
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/settings', { waitUntil: 'domcontentloaded' })

    await expect(page.locator('html')).not.toHaveAttribute('data-theme')
    await expect(
      page
        .getByRole('radiogroup', { name: 'Appearance' })
        .getByRole('radio', { name: 'System', exact: true }),
    ).toHaveAttribute('aria-checked', 'true')
    await expect.poll(() => bodyBackground(page)).toBe(DARK_BG)
  })
})

test('appearance radios have 44pt hit areas in a labelled group', async ({ page }) => {
  await page.goto('/settings', { waitUntil: 'domcontentloaded' })
  const group = page.getByRole('radiogroup', { name: 'Appearance' })
  await expect(group).toBeVisible()

  for (const label of ['System', 'Light', 'Dark']) {
    const box = await group
      .getByRole('radio', { name: label, exact: true })
      .boundingBox()
    expect(box?.width ?? 0, `${label} width`).toBeGreaterThanOrEqual(44)
    expect(box?.height ?? 0, `${label} height`).toBeGreaterThanOrEqual(44)
  }
})
