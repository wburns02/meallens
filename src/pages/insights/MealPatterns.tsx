import type { MealPatternsData } from './insightsData'

interface MealPatternsProps {
  data: MealPatternsData
}

export function MealPatterns({ data }: MealPatternsProps) {
  const max = Math.max(...data.buckets.map((b) => b.kcal), 1)

  return (
    <div className="flex flex-col gap-3">
      {data.buckets.map((b) => (
        <div key={b.label} className="flex items-center gap-3">
          <span className="w-20 shrink-0 text-sm text-ink-dim">{b.label}</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-card-raised">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-500"
              style={{ width: `${(b.kcal / max) * 100}%` }}
            />
          </div>
          <span className="tabular-nums w-12 shrink-0 text-right text-sm font-medium text-ink">
            {b.kcal.toLocaleString('en-US')}
          </span>
        </div>
      ))}
      <p className="text-[0.6875rem] text-ink-dim/80">
        Average kcal per logged day, last 30 days
      </p>
    </div>
  )
}
