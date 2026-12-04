import { mealTotals, type Meal } from '../../lib/types'

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** Compact single-meal row: photo/emoji tile, time + item names, kcal. */
export function MealRow({ meal }: { meal: Meal }) {
  const totals = mealTotals(meal)
  const names = meal.items.map((i) => i.name).join(', ')

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
      {meal.photoDataUrl ? (
        <img
          src={meal.photoDataUrl}
          alt=""
          className="h-10 w-10 shrink-0 rounded-xl border border-line object-cover"
        />
      ) : (
        <span
          aria-hidden
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card-raised text-lg"
        >
          {meal.items[0]?.emoji ?? '🍽️'}
        </span>
      )}

      <div className="min-w-[5rem] flex-1">
        <p className="break-words text-sm leading-snug text-ink">
          {names || 'Meal'}
        </p>
        <p className="tabular-nums mt-0.5 text-xs text-ink-dim">
          {formatTime(meal.timestamp)}
        </p>
      </div>

      <p className="ml-auto shrink-0 text-right">
        <span className="tabular-nums text-sm font-semibold text-ink">
          {Math.round(totals.calories)}
        </span>{' '}
        <span className="text-xs text-ink-dim">kcal</span>
      </p>
    </li>
  )
}
