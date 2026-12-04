import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BadgeCheck, Check, ChevronLeft, Minus } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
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
    <Check
      size={16}
      role="img"
      className="mx-auto block text-accent-text"
      aria-label="Included"
    />
  ) : (
    <Minus
      size={16}
      role="img"
      className="mx-auto block text-ink-dim/40"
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

  return (
    <div className="flex flex-col gap-7 pb-6">
      {/* back — this screen sits outside the tab flow */}
      <div>
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card text-ink transition-colors hover:border-ink-dim/40"
        >
          <ChevronLeft size={20} aria-hidden />
        </button>
      </div>

      {/* hero */}
      <header className="flex flex-col items-center gap-4 px-2 text-center">
        <div className="flex items-center gap-2">
          <img
            src="/brand/emblem-192.png"
            alt=""
            width={36}
            height={36}
            className="h-9 w-9 rounded-xl"
          />
          <span className="text-lg font-bold tracking-tight text-ink">
            MealLens
          </span>
        </div>
        <h1 className="text-[1.75rem] font-bold leading-tight text-ink">
          Free forever.
          <br />
          Premium goes deeper.
        </h1>
        <p className="max-w-[34ch] text-[0.9375rem] leading-relaxed text-ink-dim">
          Logging is unlimited and free. You review every item before it saves. Premium adds the deeper views.
        </p>
      </header>

      {/* comparison */}
      <Card className="p-0">
        <table className="w-full border-collapse">
          <caption className="sr-only">Free and Premium, feature by feature</caption>
          <thead>
            <tr className="border-b border-line">
              <th
                scope="col"
                className="py-3 pl-5 pr-2 text-left text-xs font-medium uppercase tracking-wide text-ink-dim"
              >
                What you get
              </th>
              <th
                scope="col"
                className="w-[3.25rem] px-1 py-3 text-center text-xs font-medium text-ink-dim"
              >
                Free
              </th>
              <th
                scope="col"
                className="w-[4.5rem] px-1 py-3 text-center text-xs font-semibold text-accent-text"
              >
                Premium
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {FEATURES.map((f) => (
              <tr key={f.label}>
                <th
                  scope="row"
                  className="py-3 pl-5 pr-2 text-left text-sm font-normal text-ink"
                >
                  {f.label}
                </th>
                <td className="px-1 py-3 text-center">
                  <FeatureMark included={f.free} />
                </td>
                <td className="px-1 py-3 text-center">
                  <FeatureMark included={f.premium} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* price / CTA */}
      <Card className="flex flex-col items-center gap-4 bg-card-raised px-5 py-7 text-center">
        {premium && !justActivated ? (
          <>
            <BadgeCheck size={34} className="text-accent-text" aria-hidden />
            <div>
              <p className="text-lg font-semibold text-ink">You're Premium</p>
              <p className="mt-1 text-sm text-ink-dim">
                Thanks for supporting MealLens.
              </p>
            </div>
            <button
              type="button"
              onClick={deactivate}
              className="inline-flex min-h-11 items-center justify-center px-4 text-xs text-ink-dim underline-offset-2 hover:underline"
            >
              Deactivate (for testing)
            </button>
          </>
        ) : (
          <>
            <div>
              <p className="tabular-nums text-4xl font-bold text-ink">
                {price}
                <span className="text-lg font-medium text-ink-dim"> / year</span>
              </p>
              <p className="mt-1 text-sm text-ink-dim">less than $3 a month</p>
            </div>
            <Button
              full
              onClick={handleStart}
              disabled={justActivated}
              className={`min-h-11 ${justActivated ? 'disabled:opacity-100' : ''}`}
            >
              {justActivated ? (
                <>
                  <Check size={18} aria-hidden /> Premium unlocked
                </>
              ) : (
                'Start Premium'
              )}
            </Button>
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                onClick={handleRestore}
                className="inline-flex min-h-11 items-center justify-center px-4 text-sm text-ink-dim underline-offset-2 hover:underline"
              >
                Restore purchase
              </button>
              {restoreFailed && (
                <p className="text-xs text-ink-dim/70">
                  No previous purchase found.
                </p>
              )}
            </div>
          </>
        )}
      </Card>

      <p className="text-center text-xs text-ink-dim">
        Demo build. Purchase is simulated.
      </p>
    </div>
  )
}
