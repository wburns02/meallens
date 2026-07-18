import { expect, test } from './helpers'

const ROUTES = ['/', '/history', '/insights', '/paywall', '/settings'] as const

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
})
