import { useEffect, useRef, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { mealTotals, type Meal } from '../../lib/types'

interface MealCardProps {
  meal: Meal
  onDelete: () => void
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function MealCard({ meal, onDelete }: MealCardProps) {
  const [armed, setArmed] = useState(false)
  const disarmTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (disarmTimer.current) clearTimeout(disarmTimer.current)
    },
    [],
  )

  const handleDelete = () => {
    if (!armed) {
      setArmed(true)
      disarmTimer.current = setTimeout(() => setArmed(false), 2500)
      return
    }
    if (disarmTimer.current) clearTimeout(disarmTimer.current)
    onDelete()
  }

  const totals = mealTotals(meal)
  const fallbackEmoji = meal.items.find((i) => i.emoji)?.emoji ?? '🍽️'
  const names = meal.items.map((i) => i.name).join(', ')

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        {meal.photoDataUrl ? (
          <img
            src={meal.photoDataUrl}
            alt=""
            className="h-14 w-14 shrink-0 rounded-xl border border-line object-cover"
          />
        ) : (
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-line bg-card-raised text-2xl">
            {fallbackEmoji}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <p className="tabular-nums text-xs font-medium text-ink-dim">
              {formatTime(meal.timestamp)}
            </p>
            <p className="tabular-nums shrink-0 text-[0.9375rem] font-bold text-accent-text">
              {Math.round(totals.calories).toLocaleString()} kcal
            </p>
          </div>
          <p className="mt-0.5 break-words text-sm font-medium text-ink">
            {names || 'Meal'}
          </p>
          <div className="tabular-nums mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-dim">
            <span>P {Math.round(totals.protein)}g</span>
            <span>C {Math.round(totals.carbs)}g</span>
            <span>F {Math.round(totals.fat)}g</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDelete}
          aria-label={armed ? 'Confirm delete meal' : 'Delete meal'}
          className={`-my-1 flex shrink-0 items-center gap-1 self-center rounded-lg p-2 transition-colors ${
            armed
              ? 'bg-protein/15 text-protein'
              : 'text-ink-dim/60 hover:bg-card-raised hover:text-ink-dim active:bg-card-raised'
          }`}
        >
          <Trash2 size={16} />
          {armed ? <span className="text-xs font-semibold">Confirm?</span> : null}
        </button>
      </div>
    </Card>
  )
}
