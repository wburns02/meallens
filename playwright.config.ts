import { defineConfig } from '@playwright/test'

// 5173 is occupied on this workstation by local-companion. Do not reuse it.
const BASE_URL = 'http://localhost:5174'

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'line',
  timeout: 30_000,
  use: {
    baseURL: BASE_URL,
    browserName: 'chromium',
    trace: 'retain-on-failure',
    // Philosophy: domcontentloaded everywhere. Never networkidle — the Vite
    // HMR websocket keeps the network permanently busy.
  },
  webServer: {
    // Keep tests on the mock analyzer. The 3090 service is for `npm run dev`.
    command: 'VITE_ANALYZER_URL= npx vite --port 5174 --strictPort',
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 30_000,
  },
  projects: [
    {
      name: 'mobile',
      use: { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 },
    },
    {
      name: 'desktop',
      use: { viewport: { width: 1280, height: 800 } },
    },
  ],
})
