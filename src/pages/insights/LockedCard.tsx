import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'

interface LockedCardProps {
  title: string
  /**
   * The first locked card carries the full pitch (copy + CTA); the rest get
   * a compact lock overlay and are tappable as a whole.
   */
  hero?: boolean
  /** Ghosted preview content rendered under the blur — pass FAKE data only. */
  children: ReactNode
}

export function LockedCard({ title, hero = false, children }: LockedCardProps) {
  const navigate = useNavigate()
  const goToPaywall = () => navigate('/paywall')

  return (
    <Card
      className="relative overflow-hidden"
      onClick={hero ? undefined : goToPaywall}
      role={hero ? undefined : 'button'}
      aria-label={hero ? undefined : `${title} — unlock with Premium`}
    >
      <div
        className="pointer-events-none select-none opacity-40 blur-sm"
        aria-hidden
      >
        <h2 className="mb-4 text-sm font-semibold text-ink">{title}</h2>
        {children}
      </div>

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-bg/40 px-6 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card-raised">
          <Lock size={18} className="text-accent-text" aria-hidden />
        </span>
        {hero ? (
          <>
            <div>
              <p className="text-base font-semibold text-ink">
                See your month, not your week
              </p>
              <p className="mt-1 text-sm text-ink-dim">
                30-day trends, macro balance and meal patterns are part of
                Premium.
              </p>
            </div>
            <Button onClick={goToPaywall} className="mt-1 px-6">
              Unlock Premium
            </Button>
          </>
        ) : (
          <p className="text-sm font-semibold text-ink">{title}</p>
        )}
      </div>
    </Card>
  )
}
