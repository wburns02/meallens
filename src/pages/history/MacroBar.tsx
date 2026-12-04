import type { MacroTotals } from '../../lib/types'

function grams(value: number): string {
  const g = Math.round(value)
  return `${g} ${g === 1 ? 'gram' : 'grams'}`
}

/**
 * Thin horizontal split bar: protein / carbs / fat segments sized by their
 * share of calories (4/4/9 kcal per gram). The bar is a text-alternative
 * image so VoiceOver reads the grams instead of skipping it.
 */
export function MacroBar({ totals }: { totals: MacroTotals }) {
  const proteinKcal = totals.protein * 4
  const carbsKcal = totals.carbs * 4
  const fatKcal = totals.fat * 9
  const sum = proteinKcal + carbsKcal + fatKcal
  const label = `Protein ${grams(totals.protein)}, carbs ${grams(totals.carbs)}, fat ${grams(totals.fat)}`

  if (sum <= 0) {
    return (
      <div
        role="img"
        aria-label={label}
        className="h-1.5 w-full rounded-full bg-card-raised"
      />
    )
  }

  const width = (kcal: number) => ({ width: `${(kcal / sum) * 100}%` })

  return (
    <div className="flex h-1.5 w-full gap-[3px]" role="img" aria-label={label}>
      <div className="min-w-1 rounded-full bg-protein" style={width(proteinKcal)} />
      <div className="min-w-1 rounded-full bg-carbs" style={width(carbsKcal)} />
      <div className="min-w-1 rounded-full bg-fat" style={width(fatKcal)} />
    </div>
  )
}
