import { useEffect, useRef, useState } from 'react'
import { CircleHelp, Trash2 } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { hapticSuccess } from '../../lib/haptics'
import { mealTotals, type Meal } from '../../lib/types'

interface MealCardProps {
  meal: Meal
  onDelete: () => void
  /** Clears the "check me" flag. Omit to hide the confirm action. */
  onConfirm?: () => void
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function MealCard({ meal, onDelete, onConfirm }: MealCardProps) {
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

  const handleConfirm = () => {
    hapticSuccess()
    onConfirm?.()
  }

  const totals = mealTotals(meal)
  const protein = Math.round(totals.protein)
  const carbs = Math.round(totals.carbs)
  const fat = Math.round(totals.fat)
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
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <p className="tabular-nums text-xs font-medium text-ink-dim">
                {formatTime(meal.timestamp)}
              </p>
              {meal.provisional ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-accent-text px-2 py-0.5 text-xs font-medium text-accent-text">
                  <CircleHelp size={12} aria-hidden />
                  Check me
                </span>
              ) : null}
              {meal.provisional && onConfirm ? (
                <Button variant="secondary" onClick={handleConfirm} className="!px-3 !py-2 !text-sm">
                  Looks right
                </Button>
              ) : null}
            </div>
            <p className="tabular-nums shrink-0 text-[0.9375rem] font-bold text-accent-text">
              {Math.round(totals.calories).toLocaleString()} kcal
            </p>
          </div>
          <p className="mt-0.5 line-clamp-2 break-words text-sm font-medium text-ink">
            {names || 'Meal'}
          </p>
          <div
            role="group"
            aria-label={`Protein ${protein} grams, carbs ${carbs} grams, fat ${fat} grams`}
            className="tabular-nums mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-dim"
          >
            <span>P {protein}g</span>
            <span>C {carbs}g</span>
            <span>F {fat}g</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDelete}
          aria-label={armed ? 'Confirm delete meal' : 'Delete meal'}
          className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 self-center rounded-lg p-2 transition-colors ${
            armed
              ? 'bg-protein/15 text-protein'
              : 'text-ink-dim/60 hover:bg-card-raised hover:text-ink-dim active:bg-card-raised'
          }`}
        >
          <Trash2 size={20} aria-hidden />
          {armed ? <span className="text-xs font-semibold">Confirm?</span> : null}
        </button>
      </div>
    </Card>
  )
}
