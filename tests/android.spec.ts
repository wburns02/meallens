import { expect, test, type Page } from './helpers'

/**
 * Pretend to be the Capacitor Android shell. Runs before the app boots.
 *
 * The fake is pinned with a setter that ignores writes: importing
 * @capacitor/core (which the Android back wiring does) overwrites
 * window.Capacitor with a web-platform instance. On a device the native
 * shell hands over the same platform, so this only matters under test.
 */
async function asAndroid(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const fake = { getPlatform: () => 'android', isPluginAvailable: () => false }
    Object.defineProperty(window, 'Capacitor', {
      configurable: true,
      get: () => fake,
      set: () => {},
    })
  })
}

/** Fire the native back event the way the Android shell does. */
function dispatchBack(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const detail = { handled: false }
    window.dispatchEvent(new CustomEvent('meallens:back', { detail }))
    return detail.handled
  })
}

/** Tiny valid 1x1 PNG, for the library input (distinct type from the JPEG helper). */
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

test.describe('android shell', () => {
  test('web control: iOS copy is present without the Capacitor global', async ({ page }) => {
    // Positive control: proves the Android absence assertions below can fail.
    await page.goto('/settings', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Made for iPhone')).toBeVisible()
    await expect(page.getByText('Rate MealLens')).toBeVisible()
    await expect(page.getByText('Apple Intelligence')).toBeVisible()

    await page.goto('/paywall', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('$34.99')).toBeVisible()
    await expect(page.getByText('Restore purchase')).toBeVisible()
  })

  test('android settings: no iOS, Apple, Tailscale or rating copy', async ({ page }) => {
    await asAndroid(page)
    await page.goto('/settings', { waitUntil: 'domcontentloaded' })

    // Wait for the Android copy so the absence checks cannot pass on a blank page.
    await expect(
      page.getByText('On-device first, private vision server fallback'),
    ).toBeVisible()
    await expect(
      page.getByText('Photos are sent over an encrypted private connection'),
    ).toBeVisible()

    const main = page.locator('main')
    await expect(main.getByText('Made for iPhone')).toHaveCount(0)
    await expect(main.getByText('Rate MealLens')).toHaveCount(0)
    await expect(main.getByText('Apple')).toHaveCount(0)
    await expect(main.getByText('Tailscale')).toHaveCount(0)
  })

  test('android paywall: free demo copy and unlock reaches insights', async ({ page }) => {
    await asAndroid(page)
    await page.goto('/paywall', { waitUntil: 'domcontentloaded' })

    const cta = page.getByRole('button', { name: 'Unlock premium (free demo)' })
    await expect(cta).toBeVisible()
    await expect(page.getByText('No charge, nothing is billed')).toBeVisible()

    const main = page.locator('main')
    await expect(main.getByText('$34.99')).toHaveCount(0)
    await expect(main.getByText('Restore purchase')).toHaveCount(0)

    await cta.click()
    await expect(page.getByText('Premium unlocked')).toBeVisible()
    await expect(page).toHaveURL(/\/insights$/, { timeout: 3000 })
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('meallens.premium')))
      .toBe('true')
  })

  test('back event: walks history, then is unhandled at Today', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.locator('nav').getByRole('link', { name: 'History' }).click()
    await expect(page).toHaveURL(/\/history$/)

    expect(await dispatchBack(page)).toBe(true)
    await expect(page).toHaveURL(/\/$/)

    expect(await dispatchBack(page)).toBe(false)
  })

  test('back event: closes the analyze sheet and stays on Today', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    // Same library input as tests/today.spec.ts.
    await page.locator('input[type=file]:not([capture])').setInputFiles({
      name: 'p.png',
      mimeType: 'image/png',
      buffer: Buffer.from(PNG_BASE64, 'base64'),
    })

    const sheet = page.getByRole('dialog', { name: 'Analyze meal photo' })
    await expect(sheet).toBeVisible()

    expect(await dispatchBack(page)).toBe(true)
    await expect(sheet).toBeHidden()
    await expect(page).toHaveURL(/\/$/)
  })
})
