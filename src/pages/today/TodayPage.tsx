import { Card } from '../../components/ui/Card'
import { useStore } from '../../lib/store'
import { dayTotals } from '../../lib/types'

export function TodayPage() {
  const { todayLog, goals, streak } = useStore()
  const totals = dayTotals(todayLog)

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-baseline justify-between">
        <h1 className="text-sm font-semibold uppercase tracking-[0.2em] text-accent [font-variant-caps:small-caps]">
          MealLens
        </h1>
        {streak > 0 ? (
          <span className="tabular-nums text-xs text-ink-dim">
            {streak} day streak
          </span>
        ) : null}
      </header>

      <Card>
        <p className="text-xs font-medium uppercase tracking-wide text-ink-dim">
          Calories today
        </p>
        <p className="tabular-nums mt-1 text-[64px] font-bold leading-none text-ink">
          {Math.round(totals.calories)}
          <span className="ml-2 text-base font-medium text-ink-dim">
            / {goals.calories} kcal
          </span>
        </p>
      </Card>

      <Card>
        <p className="text-ink">Today view is being cooked…</p>
        <p className="mt-1 text-sm text-ink-dim">
          Snap a meal, watch the macros roll in. Coming right up.
        </p>
      </Card>
    </div>
  )
}
