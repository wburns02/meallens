import type { Page } from '@playwright/test'
import { expect, makeJpeg, seed, test } from './helpers'

/** Smallest hit area allowed for a button or link (44 px target, 40 px floor). */
const MIN_HIT_PX = 40

/**
 * Write one provisional meal for today before the app boots. Same shape as the
 * Today spec's seed, kept local so this spec stands alone.
 */
async function seedProvisionalMeal(page: Page) {
  await page.addInitScript(() => {
    const now = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    localStorage.setItem(
      'meallens.v1',
      JSON.stringify({
        logs: [
          {
            date,
            meals: [
              {
                id: 'a11y-provisional',
                timestamp: now.getTime(),
                items: [
                  {
                    id: 'a11y-fi-1',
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
      }),
    )
  })
}

/**
 * Every animation on the page that is not `none`, with its effective duration
 * (ms) and iteration count, read from computed style.
 */
function animationsOnPage(page: Page) {
  return page.evaluate(() => {
    const toMs = (value: string) =>
      value.endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000
    const out: { tag: string; name: string; durationMs: number; iterations: string }[] = []
    for (const el of Array.from(document.querySelectorAll('*'))) {
      const s = getComputedStyle(el)
      const names = s.animationName.split(', ')
      if (names.every((n) => n === 'none')) continue
      const durations = s.animationDuration.split(', ').map(toMs)
      const iterations = s.animationIterationCount.split(', ')
      names.forEach((name, i) => {
        if (name === 'none') return
        out.push({
          tag: el.tagName.toLowerCase(),
          name,
          durationMs: durations[i % durations.length],
          iterations: iterations[i % iterations.length],
        })
      })
    }
    return out
  })
}

test.describe('a11y', () => {
  test('confirm: Looks right clears the Check me chip and keeps the hero total', async ({
    page,
  }) => {
    await seedProvisionalMeal(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    const hero = page.getByTestId('calorie-hero')
    const chip = page.getByText('Check me', { exact: true })
    const looksRight = page.getByRole('button', { name: 'Looks right', exact: true })
    await expect(chip).toBeVisible()
    await expect(hero).toHaveText('240')

    await looksRight.click()

    await expect(chip).toHaveCount(0)
    await expect(looksRight).toHaveCount(0)
    await expect(hero).toHaveText('240')

    // The flag is cleared in storage, not only hidden in the UI.
    await expect
      .poll(() =>
        page.evaluate(() => {
          const state = JSON.parse(localStorage.getItem('meallens.v1') ?? '{"logs":[]}') as {
            logs: { meals: { provisional?: boolean }[] }[]
          }
          return state.logs.flatMap((l) => l.meals).map((m) => m.provisional ?? null)
        }),
      )
      .toEqual([null])
  })

  test('motion: reduced motion shortens every animation on /', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await seed(page, '/')

    // The default screen has no animations at all.
    expect(await animationsOnPage(page)).toEqual([])

    // Open the Analyze sheet: its scrim fades in and its panel slides up.
    // Those inline animations are what the reduced-motion rules must neutralise.
    await page.locator('input[type=file]:not([capture])').setInputFiles({
      name: 'meal.jpg',
      mimeType: 'image/jpeg',
      buffer: makeJpeg(),
    })
    const sheet = page.getByRole('dialog', { name: 'Analyze meal photo' })
    await expect(sheet.getByText('Detected items')).toBeVisible({ timeout: 5000 })

    const animated = await animationsOnPage(page)
    expect(animated.length, 'the sheet has animations to neutralise').toBeGreaterThan(0)
    // The rules set duration to 0.01 ms and one iteration. They leave
    // animation-name alone, so the test checks the effective result.
    for (const a of animated) {
      expect(a.durationMs, `${a.tag} ${a.name}`).toBeLessThanOrEqual(0.011)
      expect(a.iterations, `${a.tag} ${a.name}`).toBe('1')
    }
  })

  test('names: every visible button and link on the four tabs has a name and a 40 px hit area', async ({
    page,
  }) => {
    const problems: string[] = []
    for (const route of ['/', '/history', '/insights', '/settings']) {
      await seed(page, route)
      const { checked, found } = await page.evaluate((minHit) => {
        const out: string[] = []
        let checked = 0
        for (const el of Array.from(document.querySelectorAll<HTMLElement>('button, a[href]'))) {
          const rect = el.getBoundingClientRect()
          if (rect.width === 0 || rect.height === 0) continue
          if (getComputedStyle(el).visibility === 'hidden') continue
          checked += 1

          const labelledBy = el.getAttribute('aria-labelledby')
          const fromLabelledBy = labelledBy
            ? labelledBy
                .split(/\s+/)
                .map((id) => document.getElementById(id)?.textContent ?? '')
                .join(' ')
            : ''
          const imgAlt = el.querySelector('img[alt]')?.getAttribute('alt') ?? ''
          const name = (
            fromLabelledBy ||
            el.getAttribute('aria-label') ||
            el.textContent ||
            imgAlt
          )
            .replace(/\s+/g, ' ')
            .trim()
          const label = `${el.tagName.toLowerCase()} "${name || el.outerHTML.slice(0, 80)}"`

          if (!name) out.push(`${label} has no accessible name`)

          // Inline text links inside a paragraph are exempt from the height floor.
          const inlineInParagraph = el.tagName === 'A' && el.parentElement?.tagName === 'P'
          if (!inlineInParagraph && rect.height < minHit) {
            out.push(`${label} is ${rect.height.toFixed(1)} px tall`)
          }
        }
        return { checked, found: out }
      }, MIN_HIT_PX)
      // A route with zero controls would pass vacuously.
      expect(checked, `${route} has visible controls to check`).toBeGreaterThan(0)
      problems.push(...found.map((p) => `${route}: ${p}`))
    }
    expect(problems).toEqual([])
  })

  test('focus: Tab from the page start reaches Snap a meal with a visible ring', async ({
    page,
  }) => {
    await seed(page, '/')
    const snap = page.getByRole('button', { name: 'Snap a meal' })

    let reached = false
    for (let i = 0; i < 6 && !reached; i += 1) {
      await page.keyboard.press('Tab')
      reached = await snap.evaluate((el) => el === document.activeElement)
    }
    expect(reached, 'Snap a meal is reachable by Tab from the page start').toBe(true)

    // Checking the style as well as the width ties this to our rule, rather than
    // to whatever focus ring the browser draws by default.
    const ring = await snap.evaluate((el) => {
      const s = getComputedStyle(el)
      return { width: s.outlineWidth, style: s.outlineStyle }
    })
    expect(parseFloat(ring.width)).toBeGreaterThan(0)
    expect(ring.style).toBe('solid')
  })
})
