import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Aperture, BadgeCheck, Check, ChevronLeft, Minus } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { isAndroid } from '../../lib/platform'
import { PREMIUM_PRICE, usePremium } from '../../lib/premium'

interface FeatureRow {
  label: string
  free: boolean
  premium: boolean
}

const FEATURES: FeatureRow[] = [
  { label: 'Unlimited photo logging', free: true, premium: true },
  { label: 'On-device analysis', free: true, premium: true },
  { label: '7-day history', free: true, premium: true },
  { label: 'Weekly insights', free: true, premium: true },
  { label: 'Full history', free: false, premium: true },
  { label: '30-day trends', free: false, premium: true },
  { label: 'Macro balance & meal patterns', free: false, premium: true },
  { label: 'Data export', free: false, premium: true },
  { label: 'Priority new features', free: false, premium: true },
]

function FeatureMark({ included }: { included: boolean }) {
  return included ? (
    <Check size={16} className="mx-auto text-accent" aria-label="Included" />
  ) : (
    <Minus
      size={16}
      className="mx-auto text-ink-dim/40"
      aria-label="Not included"
    />
  )
}

export function PaywallPage() {
  const navigate = useNavigate()
  const { premium, activate, deactivate, restore } = usePremium()
  const [justActivated, setJustActivated] = useState(false)
  const [restoreFailed, setRestoreFailed] = useState(false)

  const handleStart = () => {
    activate()
    setJustActivated(true)
    window.setTimeout(() => navigate('/insights'), 900)
  }

  const handleRestore = () => {
    const found = restore()
    setRestoreFailed(!found)
  }

  const price = `$${PREMIUM_PRICE.yearly.toFixed(2)}`
  // The Android build is a free demo: no store, no charge. Copy says so.
  const android = isAndroid()

  return (
    <div className="flex flex-col gap-7 pb-6">
      {/* back — this screen sits outside the tab flow */}
      <div>
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-ink transition-colors hover:border-ink-dim/40"
        >
          <ChevronLeft size={20} />
        </button>
      </div>

      {/* hero */}
      <header className="flex flex-col items-center gap-4 px-2 text-center">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15">
            <Aperture size={20} className="text-accent" aria-hidden />
          </span>
          <span className="text-lg font-bold tracking-tight text-ink">
            MealLens
          </span>
        </div>
        <h1 className="text-[28px] font-bold leading-tight text-ink">
          Free forever.
          <br />
          Premium goes deeper.
        </h1>
        <p className="max-w-[34ch] text-[15px] leading-relaxed text-ink-dim">
          {android
            ? 'Logging is unlimited and free. Premium unlocks deeper history and trends. This build is a free demo: nothing is charged.'
            : 'Logging is unlimited and free. Analysis tries on-device Apple Intelligence first, then a local 3090 vision model on your Tailscale network. You confirm every item. Premium funds development and unlocks depth.'}
        </p>
      </header>

      {/* comparison */}
      <Card className="p-0">
        <div className="grid grid-cols-[1fr_3.25rem_4.5rem] items-center border-b border-line px-5 py-3">
          <span className="text-xs font-medium uppercase tracking-wide text-ink-dim">
            What you get
          </span>
          <span className="text-center text-xs font-medium text-ink-dim">
            Free
          </span>
          <span className="text-center text-xs font-semibold text-accent">
            Premium
          </span>
        </div>
        <ul className="divide-y divide-line/60">
          {FEATURES.map((f) => (
            <li
              key={f.label}
              className="grid grid-cols-[1fr_3.25rem_4.5rem] items-center px-5 py-3"
            >
              <span className="pr-2 text-sm text-ink">
                {/* Android sends the photo to the private vision server, so the
                    iOS "On-device" wording would be untrue there. */}
                {android && f.label === 'On-device analysis'
                  ? 'Photo meal analysis'
                  : f.label}
              </span>
              <FeatureMark included={f.free} />
              <FeatureMark included={f.premium} />
            </li>
          ))}
        </ul>
      </Card>

      {/* price / CTA */}
      <Card className="flex flex-col items-center gap-4 bg-card-raised px-5 py-7 text-center">
        {premium && !justActivated ? (
          <>
            <BadgeCheck size={34} className="text-accent" aria-hidden />
            <div>
              <p className="text-lg font-semibold text-ink">You're Premium</p>
              <p className="mt-1 text-sm text-ink-dim">
                {android
                  ? 'Premium is on (free demo).'
                  : 'Thanks for supporting MealLens.'}
              </p>
            </div>
            <button
              type="button"
              onClick={deactivate}
              className="text-xs text-ink-dim underline-offset-2 hover:underline"
            >
              Deactivate (for testing)
            </button>
          </>
        ) : (
          <>
            {android ? (
              <div>
                <p className="text-4xl font-bold text-ink">Free demo</p>
                <p className="mt-1 text-sm text-ink-dim">
                  No charge, nothing is billed
                </p>
              </div>
            ) : (
              <div>
                <p className="tabular-nums text-4xl font-bold text-ink">
                  {price}
                  <span className="text-lg font-medium text-ink-dim"> / year</span>
                </p>
                <p className="mt-1 text-sm text-ink-dim">less than $3 a month</p>
              </div>
            )}
            <Button
              full
              onClick={handleStart}
              disabled={justActivated}
              className={justActivated ? 'disabled:opacity-100' : ''}
            >
              {justActivated ? (
                <>
                  <Check size={18} aria-hidden /> Premium unlocked
                </>
              ) : android ? (
                'Unlock premium (free demo)'
              ) : (
                'Start Premium'
              )}
            </Button>
            {android ? null : (
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={handleRestore}
                  className="text-sm text-ink-dim underline-offset-2 hover:underline"
                >
                  Restore purchase
                </button>
                {restoreFailed && (
                  <p className="text-xs text-ink-dim/70">
                    No previous purchase found.
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </Card>

      <p className="text-center text-xs text-ink-dim/60">
        {android
          ? 'Free demo: no purchase is made and nothing is billed.'
          : 'Demo build — purchase is simulated.'}
      </p>
    </div>
  )
}
