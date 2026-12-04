import { Ring } from '../../components/ui/Ring'
import type { Goals } from '../../lib/types'
import type { MacroBalanceData } from './insightsData'

interface MacroBalanceProps {
  data: MacroBalanceData
  goals: Goals
}

interface MacroRow {
  key: 'protein' | 'carbs' | 'fat'
  label: string
  color: string
  avg: number
  goal: number
  share: number
}

export function MacroBalance({ data, goals }: MacroBalanceProps) {
  const rows: MacroRow[] = [
    {
      key: 'protein',
      label: 'Protein',
      color: 'var(--color-protein)',
      avg: data.avgProtein,
      goal: goals.protein,
      share: data.shares?.protein ?? 0,
    },
    {
      key: 'carbs',
      label: 'Carbs',
      color: 'var(--color-carbs)',
      avg: data.avgCarbs,
      goal: goals.carbs,
      share: data.shares?.carbs ?? 0,
    },
    {
      key: 'fat',
      label: 'Fat',
      color: 'var(--color-fat)',
      avg: data.avgFat,
      goal: goals.fat,
      share: data.shares?.fat ?? 0,
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      {/* share bar — 2px surface gaps + direct labels so identity never
          rides on color alone */}
      {data.shares ? (
        <div>
          <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full">
            {rows.map((r) => (
              <div
                key={r.key}
                style={{ width: `${r.share}%`, backgroundColor: r.color }}
              />
            ))}
          </div>
          <div className="mt-2.5 flex flex-wrap justify-between gap-x-3 gap-y-2">
            {rows.map((r) => (
              <span key={r.key} className="flex items-center gap-1.5 text-xs">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: r.color }}
                  aria-hidden
                />
                <span className="text-ink-dim">{r.label}</span>
                <span className="tabular-nums font-medium text-ink">
                  {r.share}%
                </span>
              </span>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-ink-dim">No meals in the last 30 days.</p>
      )}

      {/* avg grams vs goal */}
      <div className="grid grid-cols-3 gap-2">
        {rows.map((r) => (
          <div key={r.key} className="flex flex-col items-center gap-1.5">
            <Ring
              value={r.avg}
              max={r.goal}
              color={r.color}
              size={76}
              strokeWidth={7}
              label={`${r.avg}g`}
              sublabel={`of ${r.goal}g`}
            />
            <span className="text-xs text-ink-dim">{r.label}</span>
          </div>
        ))}
      </div>
      <p className="-mt-2 text-center text-[0.6875rem] text-ink-dim/80">
        Average per logged day, last 30 days
      </p>
    </div>
  )
}
