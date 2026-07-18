import type { MacroTotals } from '../../lib/types'

/**
 * Thin horizontal split bar: protein / carbs / fat segments sized by their
 * share of calories (4/4/9 kcal per gram).
 */
export function MacroBar({ totals }: { totals: MacroTotals }) {
  const proteinKcal = totals.protein * 4
  const carbsKcal = totals.carbs * 4
  const fatKcal = totals.fat * 9
  const sum = proteinKcal + carbsKcal + fatKcal

  if (sum <= 0) {
    return <div className="h-1.5 w-full rounded-full bg-card-raised" />
  }

  const width = (kcal: number) => ({ width: `${(kcal / sum) * 100}%` })

  return (
    <div className="flex h-1.5 w-full gap-[3px]" role="presentation">
      <div className="min-w-1 rounded-full bg-protein" style={width(proteinKcal)} />
      <div className="min-w-1 rounded-full bg-carbs" style={width(carbsKcal)} />
      <div className="min-w-1 rounded-full bg-fat" style={width(fatKcal)} />
    </div>
  )
}
