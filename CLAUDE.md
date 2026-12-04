# MealLens (com.ecbtx.meallens)

AI photo calorie tracker. Capacitor 7 iOS shell around a bundled React 19 + Vite 8 + Tailwind 4 + TypeScript app (`webDir: dist`, no remote `server.url`: App Store 4.2). All data lives on-device (localStorage via `src/lib/store.ts`).

## Layout
- `src/App.tsx`: router + 4-tab bar (Today, History, Insights, Settings) + `/paywall` focused screen.
- `src/pages/<screen>/`: one folder per screen. `src/components/ui/`: Card, Button, Ring. `src/lib/`: store, types, premium, analyzer chain.
- `src/lib/analyzer/`: fallback chain native (Apple FoundationModels plugin) -> cloud (`VITE_ANALYZER_URL`) -> mock.
- `src/index.css`: Tailwind `@theme` tokens (dark warm palette). Colors are tokens, never raw hex in components.
- `ios/App/`: Xcode project, Capacitor pods, Swift plugin `FoundationModelsAnalyzer`. `ios/App/App/MainViewController.swift` registers it (cap sync wipes manual packageClassList entries).
- `.github/workflows/ios-testflight.yml`: cloud TestFlight build (manual dispatch, manual signing).

## Commands
- `npm ci && npm run build` (tsc -b + vite build), `npm run lint` (oxlint), `npx playwright test <file>` (runs vite on :5173, chromium mobile + desktop projects).
- Playwright uses `domcontentloaded`, never `networkidle` (Vite HMR keeps the network busy).

## Landmines
- Never register the Swift plugin through `packageClassList` (cap sync wipes it).
- Never add a `server.url` to `capacitor.config.ts`.
- Do not touch signing, `DEVELOPMENT_TEAM`, provisioning, or workflow secrets.
- The main checkout may be dirty on `tf/3090-analyzer` with a live analyzer server: work in a worktree, never run `server/`.
- Paywall (`/paywall`) is a focused full screen with no tab bar. Premium gating lives in `src/lib/premium.ts`; IAP/payment code is out of scope for builders.
- Numbers use the `.tnum` class (tabular figures).

## Do not touch (builders)
Auth, credentials, payments/IAP, signing, `ios/App/App.xcodeproj` signing settings, `.env*`, `server/`.
