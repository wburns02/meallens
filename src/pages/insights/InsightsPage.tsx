import { Link } from 'react-router-dom'
import { ChartLine } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { useStore } from '../../lib/store'
import { usePremium } from '../../lib/premium'
import {
  FAKE_MACROS,
  FAKE_PATTERNS,
  FAKE_TREND,
  lastNDays,
  macroBalance,
  mealPatterns,
  weekStats,
} from './insightsData'
import { WeekBars } from './WeekBars'
import { TrendChart } from './TrendChart'
import { MacroBalance } from './MacroBalance'
import { MealPatterns } from './MealPatterns'
import { LockedCard } from './LockedCard'

function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl bg-card-raised px-2 py-3 text-center">
      <p className="tabular-nums text-lg font-semibold leading-none text-ink">
        {value}
      </p>
      <p className="mt-1.5 text-[0.6875rem] leading-tight text-ink-dim">{label}</p>
    </div>
  )
}

function SectionTitle({ children }: { children: string }) {
  return <h2 className="mb-4 text-sm font-semibold text-ink">{children}</h2>
}

function EmptyState() {
  return (
    <Card className="flex flex-col items-center gap-4 px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card-raised">
        <ChartLine size={26} className="text-accent-text" aria-hidden />
      </span>
      <div>
        <p className="text-base font-semibold text-ink">
          Log a few meals to see insights
        </p>
        <p className="mt-1 text-sm leading-relaxed text-ink-dim">
          Your calorie trends, macro balance and eating patterns will build
          themselves from your photo log.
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

export function InsightsPage() {
  const { logs, goals } = useStore()
  const { premium } = usePremium()

  const hasAnyMeals = logs.some((l) => l.meals.length > 0)

  const week = lastNDays(logs, 7)
  const stats = weekStats(week, goals.calories)
  const trend = lastNDays(logs, 30).map((d) => d.kcal)
  const macros = macroBalance(logs)
  const patterns = mealPatterns(logs)

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-bold text-ink">Insights</h1>
      </header>

      {!hasAnyMeals ? (
        <EmptyState />
      ) : (
        <>
          {/* FREE — last 7 days */}
          <Card className="@container">
            <SectionTitle>Last 7 days</SectionTitle>
            <WeekBars days={week} goalKcal={goals.calories} />
            <div className="mt-4 grid grid-cols-1 gap-2 @min-[16rem]:grid-cols-3">
              <StatTile
                value={
                  stats.avgKcal !== null
                    ? stats.avgKcal.toLocaleString('en-US')
                    : '—'
                }
                label="avg kcal"
              />
              <StatTile value={String(stats.onTarget)} label="days on target" />
              <StatTile value={`${stats.loggedDays} of 7`} label="days logged" />
            </div>
          </Card>

          {/* PREMIUM — deeper analysis */}
          {premium ? (
            <>
              <Card>
                <SectionTitle>30-day trend</SectionTitle>
                <TrendChart
                  values={trend}
                  goalKcal={goals.calories}
                  gradientId="trend-real"
                />
              </Card>
              <Card>
                <SectionTitle>Macro balance</SectionTitle>
                <MacroBalance data={macros} goals={goals} />
              </Card>
              <Card>
                <SectionTitle>Meal patterns</SectionTitle>
                <MealPatterns data={patterns} />
              </Card>
            </>
          ) : (
            <>
              <LockedCard title="30-day trend" hero>
                <TrendChart
                  values={FAKE_TREND}
                  goalKcal={goals.calories}
                  gradientId="trend-ghost"
                />
              </LockedCard>
              <LockedCard title="Macro balance">
                <MacroBalance data={FAKE_MACROS} goals={goals} />
              </LockedCard>
              <LockedCard title="Meal patterns">
                <MealPatterns data={FAKE_PATTERNS} />
              </LockedCard>
            </>
          )}
        </>
      )}
    </div>
  )
}
