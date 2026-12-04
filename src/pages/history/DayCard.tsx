import { Link } from 'react-router-dom'
import { AlertCircle, ChevronDown, Lock } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { dayTotals, toDateKey, type DayLog } from '../../lib/types'
import { MacroBar } from './MacroBar'
import { MealRow } from './MealRow'

interface DayCardProps {
  day: DayLog
  /** Daily calorie goal; the header says whether the day went over it. */
  goalKcal: number
  /** True when this day is outside the free 7-day window for a free user. */
  locked: boolean
  open: boolean
  onToggle: () => void
}

function dayLabel(dateKey: string): string {
  const now = new Date()
  if (dateKey === toDateKey(now)) return 'Today'
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  if (dateKey === toDateKey(yesterday)) return 'Yesterday'
  const [y, m, d] = dateKey.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

function DaySummary({
  day,
  goalKcal,
  open,
  locked,
}: {
  day: DayLog
  /** When set, the kcal line also states over or under goal (as text, not colour alone). */
  goalKcal?: number
  open?: boolean
  locked?: boolean
}) {
  const totals = dayTotals(day)
  const over = goalKcal !== undefined && Math.round(totals.calories) > goalKcal
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="min-w-0">
          <span className="tabular-nums text-lg font-bold text-accent-text">
            {Math.round(totals.calories)}
          </span>{' '}
          <span className="text-xs text-ink-dim">kcal</span>
          {goalKcal !== undefined && (
            <>
              {' '}
              <span
                className={`inline-flex items-center gap-1 align-middle text-xs font-semibold ${
                  over ? 'text-ink' : 'text-ink-dim'
                }`}
              >
                {over && (
                  <AlertCircle size={13} className="text-accent-text" aria-hidden />
                )}
                {over ? 'Over goal' : 'Under goal'}
              </span>
            </>
          )}
        </p>
        <p className="tabular-nums flex shrink-0 flex-wrap gap-x-3 gap-y-1 text-xs font-medium">
          <span className="text-protein">{Math.round(totals.protein)}g P</span>
          <span className="text-carbs">{Math.round(totals.carbs)}g C</span>
          <span className="text-fat">{Math.round(totals.fat)}g F</span>
        </p>
        {!locked && (
          <ChevronDown
            size={16}
            aria-hidden
            className={`shrink-0 text-ink-dim transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
          />
        )}
      </div>
      <div className="mt-3">
        <MacroBar totals={totals} />
      </div>
    </>
  )
}

export function DayCard({ day, goalKcal, locked, open, onToggle }: DayCardProps) {
  const label = dayLabel(day.date)
  const meals = [...day.meals].sort((a, b) => a.timestamp - b.timestamp)

  if (locked) {
    return (
      <Card className="overflow-hidden p-0">
        {/* Date stays crisp — the user should see what they'd get */}
        <p className="px-5 pt-4 text-[0.9375rem] font-semibold leading-none text-ink">
          {label}
        </p>

        <div className="relative">
          <div
            aria-hidden
            className="pointer-events-none select-none px-5 pb-4 pt-3 opacity-50 blur-sm"
          >
            <DaySummary day={day} locked />
            <ul className="mt-1 divide-y divide-line/60">
              {meals.slice(0, 2).map((meal) => (
                <MealRow key={meal.id} meal={meal} />
              ))}
            </ul>
          </div>

          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-5 text-center">
            <Lock size={18} className="text-accent-text" aria-hidden />
            <p className="text-sm font-semibold text-ink">
              Unlock your full history
            </p>
            <span className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-accent-text">
              MealLens Premium
            </span>
            <Link
              to="/paywall"
              className="mt-1 inline-flex items-center justify-center rounded-xl bg-accent min-h-11 px-4 py-2 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-deep active:bg-accent-deep"
            >
              Upgrade
            </Link>
          </div>
        </div>
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden p-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="min-h-11 w-full px-5 py-4 text-left transition-colors hover:bg-card-raised/40 active:bg-card-raised/60"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="text-[0.9375rem] font-semibold text-ink">{label}</span>
          <span className="tabular-nums text-xs text-ink-dim">
            {meals.length} {meals.length === 1 ? 'meal' : 'meals'}
          </span>
        </div>
        <div className="mt-2">
          <DaySummary day={day} goalKcal={goalKcal} open={open} />
        </div>
      </button>

      <div
        className={`grid transition-[grid-template-rows] duration-300 ease-out ${
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <ul className="divide-y divide-line/60 border-t border-line px-5 py-1">
            {meals.map((meal) => (
              <MealRow key={meal.id} meal={meal} />
            ))}
          </ul>
        </div>
      </div>
    </Card>
  )
}
