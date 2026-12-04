import { test as base } from '@playwright/test'
import type { Page } from '@playwright/test'
import { expect, makeJpeg, test } from './helpers'

const sheetFor = (page: Page) => page.getByRole('dialog', { name: 'Analyze meal photo' })

/** Pick a full-size phone photo (4032x3024 JPEG drawn in the page) through the library input. */
async function pickBigPhoto(page: Page) {
  await page.evaluate(async () => {
    const c = document.createElement('canvas')
    c.width = 4032
    c.height = 3024
    const ctx = c.getContext('2d')!
    const g = ctx.createLinearGradient(0, 0, c.width, c.height)
    g.addColorStop(0, '#c0392b')
    g.addColorStop(1, '#f1c40f')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, c.width, c.height)
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = `hsl(${(i * 37) % 360} 70% 50%)`
      ctx.fillRect((i * 97) % c.width, (i * 61) % c.height, 120, 90)
    }
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.92))
    c.width = 0
    c.height = 0
    const input = document.querySelector<HTMLInputElement>('input[type=file]:not([capture])')!
    const dt = new DataTransfer()
    dt.items.add(new File([blob], 'IMG_0001.jpg', { type: 'image/jpeg' }))
    input.files = dt.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

type Stored = { logs: { date: string; meals: { id: string; photoDataUrl?: string }[] }[] }

test.describe('crash hardening', () => {
  test('a full-size photo is decoded once into small images, analyzed and logged', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await pickBigPhoto(page)
    const sheet = sheetFor(page)
    await expect(sheet.getByText('Detected items')).toBeVisible({ timeout: 10000 })

    // Preview is a downscaled data URL, never the 12MP original.
    const img = sheet.getByAltText('Meal photo')
    await expect(img).toHaveAttribute('src', /^data:image\/jpeg/)
    const natural = await img.evaluate((el: HTMLImageElement) =>
      Math.max(el.naturalWidth, el.naturalHeight),
    )
    expect(natural).toBeLessThanOrEqual(1024)
    expect(natural).toBeGreaterThan(0)

    // No photo-in-flight marker left behind once analysis is done.
    expect(await page.evaluate(() => sessionStorage.getItem('meallens.photo-inflight'))).toBeNull()

    await sheet.getByRole('button', { name: 'Log meal' }).click()
    await expect(sheet).toBeHidden()
    const thumbEdge = await page.evaluate(async () => {
      const s = JSON.parse(localStorage.getItem('meallens.v1')!) as {
        logs: { meals: { photoDataUrl?: string }[] }[]
      }
      const url = s.logs.flatMap((l) => l.meals)[0]?.photoDataUrl
      if (!url) return -1
      const im = new Image()
      im.src = url
      await im.decode()
      return Math.max(im.naturalWidth, im.naturalHeight)
    })
    expect(thumbEdge).toBe(640)
  })

  test('logging still saves when storage is full: oldest photos are dropped first', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const seeded = await page.evaluate(() => {
      const photo = 'data:image/jpeg;base64,' + 'A'.repeat(200_000)
      const logs: { date: string; meals: unknown[] }[] = []
      let n = 0
      let last = ''
      for (;;) {
        const day = new Date(Date.UTC(2025, 0, 1 + n)).toISOString().slice(0, 10)
        logs.push({
          date: day,
          meals: [
            {
              id: `old-${n}`,
              timestamp: Date.UTC(2025, 0, 1 + n),
              photoDataUrl: photo,
              items: [
                { id: `i${n}`, name: 'Old', calories: 100, protein: 1, carbs: 1, fat: 1, confidence: 0.9 },
              ],
            },
          ],
        })
        const next = JSON.stringify({ logs, goals: undefined })
        try {
          localStorage.setItem('meallens.v1', next)
          last = next
          n++
        } catch {
          logs.pop()
          localStorage.setItem('meallens.v1', last)
          return n
        }
        if (n > 500) return n
      }
    })
    expect(seeded).toBeGreaterThan(5)
    expect(seeded).toBeLessThan(500) // storage really is full
    // Fill the last gap (up to one photo) so the next write cannot fit.
    await page.evaluate(() => {
      let pad = ''
      for (const chunk of [100_000, 10_000, 1000, 100, 10, 1]) {
        for (;;) {
          try {
            localStorage.setItem('test.pad', pad + 'A'.repeat(chunk))
            pad += 'A'.repeat(chunk)
          } catch {
            break
          }
        }
      }
    })

    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('input[type=file]:not([capture])').setInputFiles({
      name: 'meal.jpg',
      mimeType: 'image/jpeg',
      buffer: makeJpeg(),
    })
    const sheet = sheetFor(page)
    await expect(sheet.getByText('Detected items')).toBeVisible({ timeout: 5000 })
    await sheet.getByRole('button', { name: 'Log meal' }).click()
    await expect(page.getByRole('status')).toContainText('Meal logged')

    await expect
      .poll(() =>
        page.evaluate(() => {
          const s = JSON.parse(localStorage.getItem('meallens.v1')!) as Stored
          const meals = s.logs.flatMap((l) => l.meals)
          return {
            total: meals.length,
            newSaved: meals.some((m) => !m.id.startsWith('old-')),
            oldestLostPhoto: !s.logs.find((l) => l.date === '2025-01-01')?.meals[0]?.photoDataUrl,
          }
        }),
      )
      .toEqual({ total: seeded + 1, newSaved: true, oldestLostPhoto: true })
  })

  test('a reload during a photo shows a restart notice once', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => sessionStorage.setItem('meallens.photo-inflight', '1'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('status')).toContainText('MealLens restarted while reading that photo')
    const log = await page.evaluate(() => localStorage.getItem('meallens.crashlog'))
    expect(log).toContain('reload')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).not.toBeEmpty()
    await expect(page.getByText('MealLens restarted while reading that photo')).toHaveCount(0)
  })

  test('malformed stored meals are skipped instead of blanking the app', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => {
      const today = new Date()
      const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
      localStorage.setItem(
        'meallens.v1',
        JSON.stringify({ logs: [{ date: key, meals: null }, null, { date: '2025-01-01', meals: [null] }] }),
      )
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Nothing logged yet today')).toBeVisible()
  })
})

test('corrupt stored goals and items fall back to safe values', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => {
    const today = new Date()
    const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    localStorage.setItem(
      'meallens.v1',
      JSON.stringify({
        goals: { calories: { bad: true }, protein: 'x', carbs: -5, fat: null },
        logs: [
          {
            date: key,
            meals: [
              {
                id: 'm1',
                timestamp: Date.now(),
                items: [null, { name: { x: 1 }, calories: '300', protein: 10, carbs: 5, fat: 2 }],
              },
            ],
          },
        ],
      }),
    )
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  const main = page.locator('main')
  await expect(main).toContainText(/2,?200/)
  await expect(main).toContainText('Unnamed item')
  await expect(main).not.toContainText('NaN')
  await expect(main).not.toContainText('[object Object]')
})

// Uses the bare Playwright test: the boundary logs MEALLENS_CRASH to the console on purpose.
base('a render error shows the recovery screen, not a blank app', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('meallens.onboarded', '1'))
  await page.goto('/?crash=render', { waitUntil: 'domcontentloaded' })
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Something went wrong')
  await expect(alert).toContainText('Your logged meals are safe')
  const btn = alert.getByRole('button', { name: 'Reopen MealLens' })
  await expect(btn).toBeVisible()
  const box = await btn.boundingBox()
  expect(box!.height).toBeGreaterThanOrEqual(44)
  expect(await page.evaluate(() => localStorage.getItem('meallens.crashlog'))).toContain('render')
})
