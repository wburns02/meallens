import { expect, test, type Page } from './helpers'

/**
 * Pretend to be the Capacitor Android shell. Runs before the app boots.
 *
 * Loading @capacitor/app (the Android back wiring does, lazily) runs
 * @capacitor/core, which both replaces window.Capacitor and assigns
 * getPlatform onto the existing object. A Proxy that swallows every write
 * and always answers as Android survives both, so the platform cannot flip
 * back to web on a later re-render. On a device the native shell supplies
 * the same answer.
 */
async function asAndroid(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __native: { listeners: Record<string, () => void>; exited: boolean }
    }
    w.__native = { listeners: {}, exited: false }
    const own: Record<string, unknown> = {
      getPlatform: () => 'android',
      isPluginAvailable: () => false,
      isNativePlatform: () => true,
      // Stand-in for the native plugin bridge so @capacitor/app loads under test.
      registerPlugin: () => ({
        addListener: async (name: string, cb: () => void) => {
          w.__native.listeners[name] = cb
          return { remove: async () => {} }
        },
        exitApp: async () => {
          w.__native.exited = true
        },
      }),
    }
    const fake = new Proxy(own, {
      get: (target, key: string) => target[key],
      set: () => true,
    })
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

  test('android today: camera fallback hint is shown', async ({ page }) => {
    await asAndroid(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Camera not opening?')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add from library' })).toBeVisible()
  })

  test('web control: no camera fallback hint without the Capacitor global', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('button', { name: 'Add from library' })).toBeVisible()
    await expect(page.getByText('Camera not opening?')).toHaveCount(0)
  })

  test('android about: shows the Android release version', async ({ page }) => {
    await asAndroid(page)
    await page.goto('/settings', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('1.0.0', { exact: true })).toBeVisible()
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
    await expect(main.getByText('3090')).toHaveCount(0)
    await expect(main.getByText('cloud-v1')).toHaveCount(0)
    await expect(main.getByText('Private vision server', { exact: true })).toBeVisible()

    // Let the lazy @capacitor/app import settle, force a re-render, and check
    // the platform did not flip back to web.
    await page.waitForTimeout(500)
    await page.locator('nav').getByRole('link', { name: 'Today' }).click()
    await page.locator('nav').getByRole('link', { name: 'Settings' }).click()
    await expect(
      page.getByText('On-device first, private vision server fallback'),
    ).toBeVisible()
    await expect(main.getByText('Made for iPhone')).toHaveCount(0)
    await expect(
      page.getByText(
        'Photos are sent over an encrypted private connection to a vision model that estimates nutrition. You confirm every item before it logs. If the server cannot be reached you see an error and nothing is logged.',
      ),
    ).toBeVisible()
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
    await expect(main.getByText('/ year')).toHaveCount(0)
    await expect(main.getByText('Photo meal analysis')).toBeVisible()
    await expect(main.getByText('On-device analysis')).toHaveCount(0)
    await expect(main.getByText('less than $3 a month')).toHaveCount(0)
    await expect(
      page.getByText(
        'Logging is unlimited and free. Premium unlocks deeper history and trends. This build is a free demo: nothing is charged.',
      ),
    ).toBeVisible()
    await expect(
      page.getByText('Free demo: no purchase is made and nothing is billed.'),
    ).toBeVisible()

    await cta.click()
    await expect(page.getByText('Premium unlocked')).toBeVisible()
    await expect(page).toHaveURL(/\/insights$/, { timeout: 3000 })
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('meallens.premium')))
      .toBe('true')

    // After the click the page has re-rendered: still Android copy.
    await page.goto('/paywall', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Premium is on (free demo).')).toBeVisible()
    await expect(page.getByText('Thanks for supporting MealLens.')).toHaveCount(0)
  })

  test('android back button: wired to the app, exits only at Today', async ({ page }) => {
    await asAndroid(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect
      .poll(() =>
        page.evaluate(
          () => typeof (window as any).__native.listeners.backButton === 'function',
        ),
      )
      .toBe(true)

    const press = () =>
      page.evaluate(async () => {
        const n = (window as any).__native
        n.listeners.backButton()
        await new Promise((r) => setTimeout(r, 100))
        return n.exited as boolean
      })

    await page.locator('nav').getByRole('link', { name: 'History' }).click()
    await expect(page).toHaveURL(/\/history$/)
    expect(await press()).toBe(false) // consumed: went back to Today
    await expect(page).toHaveURL(/\/$/)
    expect(await press()).toBe(true) // nothing left: the app exits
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
