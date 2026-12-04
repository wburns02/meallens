import { Card } from '../../components/ui/Card'
import { Ring } from '../../components/ui/Ring'
import type { Goals, MacroTotals } from '../../lib/types'

interface CalorieHeroProps {
  totals: MacroTotals
  goals: Goals
}

const MACROS = [
  { key: 'protein', label: 'Protein', color: 'var(--color-protein)', text: 'text-protein' },
  { key: 'carbs', label: 'Carbs', color: 'var(--color-carbs)', text: 'text-carbs' },
  { key: 'fat', label: 'Fat', color: 'var(--color-fat)', text: 'text-fat' },
] as const

export function CalorieHero({ totals, goals }: CalorieHeroProps) {
  const consumed = Math.round(totals.calories)
  const fraction = goals.calories > 0 ? consumed / goals.calories : 0
  const over = fraction > 1
  const remaining = goals.calories - consumed

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-xs font-medium uppercase tracking-widest text-ink-dim">
          Consumed
        </p>
        <p
          aria-live="polite"
          className={`tabular-nums text-xs font-medium ${over ? 'text-protein' : 'text-ink-dim'}`}
        >
          {over
            ? `${Math.abs(remaining).toLocaleString()} kcal over`
            : `${remaining.toLocaleString()} kcal left`}
        </p>
      </div>

      <p
        data-testid="calorie-hero"
        className="tabular-nums mt-2 text-[clamp(2.75rem,13vw,4rem)] font-bold leading-none tracking-tight text-ink"
      >
        {consumed.toLocaleString()}
      </p>
      <p className="tabular-nums mt-1.5 text-sm text-ink-dim">
        / {goals.calories.toLocaleString()} kcal
      </p>

      <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-card-raised">
        <div
          className={`h-full rounded-full transition-[width,background-color] duration-500 ease-out ${
            over ? 'bg-protein' : 'bg-accent'
          }`}
          style={{ width: `${Math.min(fraction, 1) * 100}%` }}
        />
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2">
        {MACROS.map((m) => (
          <div key={m.key} className="flex min-w-0 flex-col items-center gap-2">
            <Ring
              value={totals[m.key]}
              max={goals[m.key]}
              color={m.color}
              size={88}
              strokeWidth={7}
              label={`${Math.round(totals[m.key])}`}
              sublabel={`/ ${goals[m.key]}g`}
              ariaLabel={`${m.label} ${Math.round(totals[m.key])} of ${goals[m.key]} grams`}
            />
            <span
              className={`min-w-0 break-words text-center text-xs font-medium ${m.text}`}
            >
              {m.label}
            </span>
          </div>
        ))}
      </div>
    </Card>
  )
}
