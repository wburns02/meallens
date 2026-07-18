# MealLens Foundation Models eval kit

Answers one question: **is Apple's on-device model good enough at estimating
nutrition from food photos to build MealLens on it?** Runs on a Mac with the
Xcode 27 beta. Budget: ~30 minutes plus cooking time.

The harness mirrors the production app exactly: same 640px-long-edge
downscale (`src/pages/today/AnalyzeSheet.tsx`), same `@Generable` schema and
instructions as the Capacitor plugin sketch
(`ios/App/App/FoundationModelsAnalyzer/FoundationModelsAnalyzerPlugin.swift`).

## Contents

| File | What |
|---|---|
| `FMEval/` | Swift package; `fmeval` CLI that runs photos through Foundation Models |
| `truth.csv` | 15 seeded meals with ground-truth macros. Photograph your versions, adjust numbers |
| `score.py` | Stdlib-only scorer; joins results with truth, prints the verdict |

## Runbook

### 0. Machine prep (once)

1. Install **Xcode 27 beta** from developer.apple.com/download (or
   `xcodes install 27.0-beta`). Then:
   ```
   sudo xcode-select -s /Applications/Xcode-beta.app
   swift --version   # expect a 6.x toolchain from the 27 beta
   ```
2. **Enable Apple Intelligence**: System Settings > Apple Intelligence &
   Siri > turn on, wait for the model download to finish (Wi-Fi + power,
   can take a while on a fresh machine). `fmeval` checks availability and
   tells you if the model isn't ready.

### 1. Photograph the 15 meals

`truth.csv` seeds 15 meals with realistic macros. Photograph your own
versions and edit the numbers to match what you actually plated (weigh or
measure the big-ticket items: protein portion, rice/pasta volume, PB
tablespoons).

Realism rules — this is a field test, not a studio shoot:

- Shoot with the **iPhone**, AirDrop to the Mac (HEIC is fine, fmeval
  reads it). Name files to match the `photo` column, extension ignored
  (`06-pizza-salad.HEIC` matches `06-pizza-salad.jpg`).
- **Mixed lighting**: some kitchen overhead, some window light, at least
  two dim evening shots.
- **Messy plates**: sauce smears, items overlapping, a fork in frame.
  Two or three shot at a lazy angle, not top-down.
- Normal plates/bowls you actually eat off. No garnish styling.
- If you swap a meal, update its row (macros AND the `"N items: ..."`
  prefix in notes — score.py parses that for item-count agreement).

Drop them all in one directory, e.g. `~/meallens-eval/photos/`.

### 2. Run the eval

```
cd mac-prototype/FMEval
swift run -c release fmeval run \
  --photos ~/meallens-eval/photos \
  --truth ../truth.csv \
  --out ../results.csv
```

Notes:

- First build compiles the package; no network needed (zero dependencies).
- Results append per photo as it goes. If it dies mid-run, re-run the
  same command; finished photos are skipped (`--force` to redo all).
- Guardrail refusals and timeouts are logged into the CSV and the run
  continues. A refusal on a normal food photo is itself a data point.
- `--timeout 240` if the first photo is slow (cold model load).

### 3. Score it

```
cd mac-prototype
python3 score.py --results results.csv --truth truth.csv
```

### 4. Decide

| Verdict | Criteria | Action |
|---|---|---|
| **PASS** | ≥60% of photos within 20% kcal error AND mean macro error ≤35% | Build on Foundation Models. Do the on-device spot check (below), then proceed |
| **MARGINAL** | ≥60% within 30% kcal AND mean macro error ≤45% | Retest with the PCC cloud model (`--model cloud`) once the entitlement lands. If cloud passes: on-device first, PCC fallback on low confidence |
| **FAIL** (identifies foods, numbers unusable) | item-count agreement ≥50% or ≥30% within 30% kcal | Custom vision model route (fine-tuned/Core ML or served model). Re-scope cost before committing |
| **FAIL** (can't identify foods) | everything else | Kill the Apple-model angle: commercial cloud LLM if unit economics work, else kill the feature |

### Caveat: macOS host ≠ iPhone

This eval runs the Foundation Models stack on **macOS**. Quality should be
close to iPhone-on-device (same model family) but is **not identical** —
different hardware, thermal envelope, and possibly a different model
variant/quantization. A PASS here still requires **one on-device spot
check**: push 3–4 of the same photos through the app's
`FoundationModelsAnalyzer` plugin on an iPhone running the iOS 27 beta
before committing the roadmap. Latency numbers especially do not transfer;
treat Mac latency as a lower bound.

## Step 2 prep: PCC entitlement + Small Business Program

Do these in parallel with the eval — both have Apple-side lag time.

**Private Cloud Compute entitlement** (needed for `--model cloud`):

1. developer.apple.com → Account → Certificates, Identifiers & Profiles →
   Identifiers → select the MealLens App ID → Capabilities tab. Look for
   the Private Cloud Compute / cloud model capability. If it's
   request-gated (most likely for a beta), the request form is linked from
   the capability row, or under Account → Program Resources → contact-us
   with the capability request category.
2. In the request, name the app, the use case (on-device-first nutrition
   estimation with cloud fallback for low-confidence photos), and that no
   photo leaves the device except to PCC.
3. When granted, add the entitlement to `ios/App/App/App.entitlements`
   and wire the PCC session in `FMEval/Sources/fmeval/Analyzer.swift`
   (marked TODO block in the `.cloud` branch).

**Small Business Program** (15% commission instead of 30% — matters for
MealLens subscription pricing):

1. Confirm enrollment: App Store Connect (appstoreconnect.apple.com) →
   Business (or Agreements, Tax, and Banking) → App Store Small Business
   Program section shows your status.
2. If not enrolled: developer.apple.com/app-store/small-business-program →
   Enroll. Requirements: <$1M proceeds prior calendar year (trivially true
   pre-launch), all Agreements/Tax/Banking forms Active as the Account
   Holder.
3. Enrollment applies from the next fiscal month, so file it before the
   paywall ships, not after.

## Flagged: unverified Swift API

`fmeval` was written on Linux against SDK documentation; it could not be
compiled here. One surface is genuinely unverified — **image input to
`LanguageModelSession`** (new in the iOS 27 / macOS 27 SDKs). It is
isolated in `makeImagePrompt(text:image:)` in
`FMEval/Sources/fmeval/Analyzer.swift` with fix instructions in the
comment above it. If `swift run` fails to compile, that function is
almost certainly the only thing to fix. Minor also-check items are listed
in the same comment block.
