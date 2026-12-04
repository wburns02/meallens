/** Portion multipliers offered by the analyze sheet. 1 = the analyzer's estimate. */
export const PORTION_STEPS: readonly number[] = [0.5, 0.75, 1, 1.25, 1.5, 2]

/**
 * Scale one analyzer item to a portion. Always pass the ORIGINAL (1x) values:
 * scaling an already-scaled item compounds the rounding and the multiplier.
 */
export function scaleItem(
  base: { calories: number; protein: number; carbs: number; fat: number },
  portion: number,
): { calories: number; protein: number; carbs: number; fat: number } {
  const oneDecimal = (n: number) => Math.round(n * 10) / 10
  return {
    calories: Math.round(base.calories * portion),
    protein: oneDecimal(base.protein * portion),
    carbs: oneDecimal(base.carbs * portion),
    fat: oneDecimal(base.fat * portion),
  }
}

/** Plain-language read of an analyzer confidence (0..1). */
export function confidenceLabel(
  c: number,
): 'Looks right' | 'Worth a check' | 'Best guess' {
  if (c >= 0.8) return 'Looks right'
  if (c >= 0.5) return 'Worth a check'
  return 'Best guess'
}
