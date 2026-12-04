import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { useStore } from '../../lib/store'
import { dayTotals, toDateKey } from '../../lib/types'
import { DayCard } from './DayCard'
import { isPremium } from './premium'

/** Oldest date key (inclusive) still inside the free 7-calendar-day window. */
function freeWindowFloor(): string {
  const d = new Date()
  d.setDate(d.getDate() - 6)
  return toDateKey(d)
}

function EmptyState() {
  return (
    <Card className="flex flex-col items-center gap-4 px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card-raised">
        <CalendarDays size={26} className="text-accent-text" aria-hidden />
      </span>
      <div>
        <p className="text-base font-semibold text-ink">No meals logged yet</p>
        <p className="mt-1 text-sm leading-relaxed text-ink-dim">
          Snap your first meal on the Today tab and your day-by-day history
          will build itself here.
        </p>
      </div>
      <Link
        to="/"
        className="inline-flex items-center justify-center rounded-xl bg-accent px-5 py-3 text-[0.9375rem] font-semibold text-accent-ink transition-colors hover:bg-accent-deep active:bg-accent-deep"
      >
        Log a meal
      </Link>
    </Card>
  )
}

export function HistoryPage() {
  const { logs } = useStore()
  const [openDate, setOpenDate] = useState<string | null>(null)
  const premium = isPremium()

  const days = logs
    .filter((l) => l.meals.length > 0)
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))

  const totalKcal = days.reduce((sum, d) => sum + dayTotals(d).calories, 0)
  const avgKcal = days.length > 0 ? Math.round(totalKcal / days.length) : 0
  const floor = freeWindowFloor()

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-bold text-ink">History</h1>
        {days.length > 0 && (
          <p className="tabular-nums mt-1 text-sm text-ink-dim">
            {days.length} {days.length === 1 ? 'day' : 'days'} · {avgKcal}{' '}
            kcal/day avg
          </p>
        )}
      </header>

      {days.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {days.map((day) => (
              <DayCard
                key={day.date}
                day={day}
                locked={!premium && day.date < floor}
                open={openDate === day.date}
                onToggle={() =>
                  setOpenDate((prev) => (prev === day.date ? null : day.date))
                }
              />
            ))}
          </div>

          {premium && (
            <p className="pb-2 text-center text-xs text-ink-dim">
              Premium · full history unlocked
            </p>
          )}
        </>
      )}
    </div>
  )
}
