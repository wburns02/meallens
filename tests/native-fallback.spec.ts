import { expect } from '@playwright/test'
import { test, makeJpeg } from './helpers'

// Regression: on a real iPhone the FoundationModelsAnalyzer plugin is
// REGISTERED but rejects with UNAVAILABLE until iOS 27 wiring lands. The
// analyzer chain must fall back to the demo model instead of dead-ending
// in the error state (caught live on TestFlight build 5).
test.describe('native analyzer fallback', () => {
  test('photo flow completes via mock when the native plugin rejects', async ({ page }) => {
    await page.addInitScript(() => {
      ;(window as unknown as { Capacitor: unknown }).Capacitor = {
        isPluginAvailable: (name: string) => name === 'FoundationModelsAnalyzer',
        Plugins: {
          FoundationModelsAnalyzer: {
            analyze: () =>
              Promise.reject(
                Object.assign(new Error('FoundationModels requires iOS 27'), {
                  code: 'UNAVAILABLE',
                }),
              ),
          },
        },
      }
    })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => localStorage.clear())
    await page.reload({ waitUntil: 'domcontentloaded' })

    const libInput = page.locator('input[type="file"]:not([capture])').first()
    await libInput.setInputFiles({
      name: 'phone-meal.jpg',
      mimeType: 'image/jpeg',
      buffer: makeJpeg(),
    })

    // The flow must reach editable results (mock fallback), not the error state.
    await expect(page.locator('input[type="text"]').first()).toBeVisible({ timeout: 8000 })
    await expect(page.getByText(/requires iOS 27|unavailable/i)).toHaveCount(0)

    await page.getByRole('button', { name: /log meal/i }).click()
    await expect(page.getByText(/meal logged/i)).toBeVisible({ timeout: 5000 })

    const stored = await page.evaluate(
      () => JSON.parse(localStorage.getItem('meallens.v1') ?? '{}'),
    )
    const meals = (stored.logs ?? []).flatMap(
      (l: { meals: unknown[] }) => l.meals,
    )
    expect(meals.length).toBe(1)
  })
})
