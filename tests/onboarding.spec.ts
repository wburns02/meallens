import type { Page } from '@playwright/test'
import { expect, fresh, test } from './helpers'

/** The three welcome screens, in order. Copy is the product promise, so match exactly. */
const SCREENS = [
  {
    title: 'Snap your plate',
    body: 'One photo and MealLens estimates calories and macros.',
  },
  {
    title: 'You stay in charge',
    body: 'Check every item, change the portion, then log. Nothing is saved until you say so.',
  },
  {
    title: 'Your meals stay here',
    body: 'Logging is free and unlimited. Your meals live on this phone. Premium only adds deeper insights.',
  },
] as const

/** The welcome layer, by its accessible name. */
function welcome(page: Page) {
  return page.getByRole('dialog', { name: 'Welcome to MealLens' })
}

/** The persisted onboarding flag, read straight from storage. */
function flag(page: Page) {
  return page.evaluate(() => localStorage.getItem('meallens.onboarded'))
}

/** The app is up once the tab bar renders, which only happens after onboarding. */
async function expectAppShown(page: Page) {
  await expect(page.locator('nav').getByRole('link', { name: 'Today' })).toBeVisible()
}

test.describe('onboarding', () => {
  test('first launch shows onboarding; Next reaches all three pages; Get started dismisses it', async ({
    page,
  }) => {
    await fresh(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    const dialog = welcome(page)
    await expect(dialog).toBeVisible()

    for (const [i, screen] of SCREENS.entries()) {
      await expect(dialog.getByRole('heading', { level: 1 })).toHaveText(screen.title)
      await expect(dialog.getByText(screen.body, { exact: true })).toBeVisible()
      await expect(
        dialog.getByRole('group', { name: `Page ${i + 1} of ${SCREENS.length}` }),
      ).toBeVisible()
      if (i < SCREENS.length - 1) {
        await dialog.getByRole('button', { name: 'Next', exact: true }).click()
      }
    }

    // Last page: no Skip, and the primary button is Get started.
    await expect(dialog.getByRole('button', { name: 'Skip', exact: true })).toHaveCount(0)
    await dialog.getByRole('button', { name: 'Get started', exact: true }).click()

    await expect(dialog).toHaveCount(0)
    await expectAppShown(page)
    await expect.poll(() => flag(page)).toBe('1')
  })

  test('Skip on page one dismisses onboarding and sets the flag', async ({ page }) => {
    await fresh(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    const dialog = welcome(page)
    await expect(dialog.getByRole('heading', { level: 1 })).toHaveText(SCREENS[0].title)
    await dialog.getByRole('button', { name: 'Skip', exact: true }).click()

    await expect(dialog).toHaveCount(0)
    await expectAppShown(page)
    await expect.poll(() => flag(page)).toBe('1')
  })

  test('after a reload, first-launch onboarding does not return', async ({ page }) => {
    await fresh(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    const dialog = welcome(page)
    for (let i = 0; i < SCREENS.length - 1; i++) {
      await dialog.getByRole('button', { name: 'Next', exact: true }).click()
    }
    await dialog.getByRole('button', { name: 'Get started', exact: true }).click()
    await expectAppShown(page)

    await page.reload({ waitUntil: 'domcontentloaded' })
    // Wait for the app to paint before asserting absence, so the check is not vacuous.
    await expectAppShown(page)
    await expect(welcome(page)).toHaveCount(0)
  })

  test('every onboarding button is at least 44 px tall', async ({ page }) => {
    await fresh(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    const dialog = welcome(page)
    for (const [i, screen] of SCREENS.entries()) {
      await expect(dialog.getByRole('heading', { level: 1 })).toHaveText(screen.title)
      const names = i < SCREENS.length - 1 ? ['Skip', 'Next'] : ['Get started']
      await expect(dialog.getByRole('button')).toHaveCount(names.length)

      for (const name of names) {
        const box = await dialog.getByRole('button', { name, exact: true }).boundingBox()
        expect(box, `${name} on page ${i + 1} has a layout box`).not.toBeNull()
        expect(box?.height ?? 0, `${name} height on page ${i + 1}`).toBeGreaterThanOrEqual(44)
      }

      if (i < SCREENS.length - 1) {
        await dialog.getByRole('button', { name: 'Next', exact: true }).click()
      }
    }
  })

  test('URL params ?seed=demo and ?onboarding=skip do not bypass it', async ({ page }) => {
    await fresh(page)
    await page.goto('/?seed=demo', { waitUntil: 'domcontentloaded' })
    await expect(welcome(page)).toBeVisible()
    await expect(page.locator('nav')).toHaveCount(0)

    await page.goto('/?onboarding=skip', { waitUntil: 'domcontentloaded' })
    await expect(welcome(page)).toBeVisible()
    await expect(page.locator('nav')).toHaveCount(0)
  })
})
