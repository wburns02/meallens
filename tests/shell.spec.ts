import { expect, test } from './helpers'

const ROUTES = ['/', '/history', '/insights', '/paywall', '/settings'] as const
const TAB_NAMES = ['Today', 'History', 'Insights', 'Settings'] as const

test.describe('app shell', () => {
  for (const route of ROUTES) {
    test(`renders ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('main')).not.toBeEmpty()
      const nav = page.locator('nav')
      if (route === '/paywall') {
        await expect(nav).toHaveCount(0)
      } else {
        await expect(nav).toBeVisible()
      }
    })
  }

  test('tab bar navigates and tracks the active tab', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const tab = (name: string) => page.locator('nav').getByRole('link', { name })

    await expect(tab('Today')).toHaveAttribute('aria-current', 'page')

    await tab('History').click()
    await expect(page).toHaveURL(/\/history$/)
    await expect(tab('History')).toHaveAttribute('aria-current', 'page')
    await expect(tab('Today')).not.toHaveAttribute('aria-current', 'page')

    await tab('Insights').click()
    await expect(page).toHaveURL(/\/insights$/)
    await expect(tab('Insights')).toHaveAttribute('aria-current', 'page')

    await tab('Settings').click()
    await expect(page).toHaveURL(/\/settings$/)
    await expect(tab('Settings')).toHaveAttribute('aria-current', 'page')

    await tab('Today').click()
    await expect(page).toHaveURL(/\/$/)
    await expect(tab('Today')).toHaveAttribute('aria-current', 'page')
  })

  test('every tab link has a hit area of at least 44 by 44 px', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    for (const name of TAB_NAMES) {
      const link = page.locator('nav').getByRole('link', { name })
      await expect(link).toBeVisible()
      const box = await link.boundingBox()
      expect(box, `${name} tab has a layout box`).not.toBeNull()
      expect(box?.width ?? 0, `${name} tab width`).toBeGreaterThanOrEqual(44)
      expect(box?.height ?? 0, `${name} tab height`).toBeGreaterThanOrEqual(44)
    }
  })

  test('tab bar is named Primary', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('nav')).toHaveAccessibleName('Primary')
  })

  test('Today tab uses the utensils icon, not the camera', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const today = page.locator('nav').getByRole('link', { name: 'Today' })
    await expect(today.locator('svg[class*="lucide-utensils"]')).toHaveCount(1)
    await expect(today.locator('svg[class*="lucide-camera"]')).toHaveCount(0)
  })

  test('tapping every tab is a silent no-op for haptics on web', async ({ page }) => {
    // The helpers collector fails the test on any console error, so a haptics
    // call that threw or rejected on web would surface here.
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    for (const name of TAB_NAMES) {
      await page.locator('nav').getByRole('link', { name }).click()
    }
    await expect(page).toHaveURL(/\/settings$/)
  })
})
