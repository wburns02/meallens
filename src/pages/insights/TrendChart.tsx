interface TrendChartProps {
  /** Daily kcal, oldest first (zero-filled for unlogged days). */
  values: number[]
  goalKcal: number
  /** Unique-per-instance id for the gradient def. */
  gradientId: string
}

const W = 336
const H = 104
const TOP = 8
const BASELINE = 96

/**
 * Text alternative. Values are zero-filled for unlogged days, so the average
 * is taken over logged days only (value > 0), and the day count says how many.
 */
function trendSummary(values: number[], goalKcal: number): string {
  const goal = `goal ${goalKcal.toLocaleString('en-US')} kcal`
  const logged = values.filter((v) => v > 0)
  const n = values.length
  if (logged.length === 0) {
    return `Trend: no meals logged in the last ${n} days, ${goal}.`
  }
  const avg = Math.round(logged.reduce((sum, v) => sum + v, 0) / logged.length)
  return `Trend: average ${avg.toLocaleString('en-US')} kcal on ${logged.length} of the last ${n} days, ${goal}.`
}

export function TrendChart({ values, goalKcal, gradientId }: TrendChartProps) {
  const yMax = Math.max(...values, goalKcal, 100) * 1.06
  const n = values.length
  const stepX = n > 1 ? W / (n - 1) : 0
  const x = (i: number) => i * stepX
  const y = (v: number) => BASELINE - (v / yMax) * (BASELINE - TOP)

  const linePath = values
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join(' ')
  const areaPath = `${linePath} L${W},${BASELINE} L0,${BASELINE} Z`
  const goalY = y(goalKcal)
  const last = values[n - 1] ?? 0

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      role="img"
      aria-label={trendSummary(values, goalKcal)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity={0.28} />
          <stop offset="100%" stopColor="var(--color-accent)" stopOpacity={0} />
        </linearGradient>
      </defs>

      <line
        x1={0}
        y1={BASELINE}
        x2={W}
        y2={BASELINE}
        stroke="var(--color-line)"
        strokeWidth={1}
      />
      <line
        x1={0}
        y1={goalY}
        x2={W}
        y2={goalY}
        stroke="var(--color-ink-dim)"
        strokeWidth={1}
        strokeDasharray="3 4"
        opacity={0.55}
      />
      <text
        x={W}
        y={goalY - 4}
        textAnchor="end"
        fontSize={9}
        fill="var(--color-ink-dim)"
        className="tabular-nums"
      >
        goal {goalKcal.toLocaleString('en-US')}
      </text>

      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path
        d={linePath}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* today marker, ringed with the card surface so it reads on the line */}
      <circle
        cx={x(n - 1)}
        cy={y(last)}
        r={3.5}
        fill="var(--color-accent)"
        stroke="var(--color-card)"
        strokeWidth={2}
      />
    </svg>
  )
}
