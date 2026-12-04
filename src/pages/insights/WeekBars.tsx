import type { DayPoint } from './insightsData'

interface WeekBarsProps {
  days: DayPoint[]
  goalKcal: number
}

const W = 336
const H = 158
const TOP = 18
const BASELINE = 132
const LABEL_Y = 152

/** "2026-12-04" -> "Fri". Local-date parse so the weekday never shifts. */
function shortWeekday(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short' })
}

/** Text alternative for the chart, built from the same days the bars draw. */
function weekSummary(days: DayPoint[], goalKcal: number): string {
  const parts = days.map((d) =>
    d.logged
      ? `${shortWeekday(d.key)} ${d.kcal.toLocaleString('en-US')}`
      : `${shortWeekday(d.key)} not logged`,
  )
  return `Calories per day for the last ${days.length} days: ${parts.join(', ')}. Goal ${goalKcal.toLocaleString('en-US')} kcal.`
}

/** Bar with rounded top corners only, anchored flat to the baseline. */
function barPath(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, h, w / 2)
  return [
    `M${x},${y + h}`,
    `V${y + rr}`,
    `Q${x},${y} ${x + rr},${y}`,
    `H${x + w - rr}`,
    `Q${x + w},${y} ${x + w},${y + rr}`,
    `V${y + h}`,
    'Z',
  ].join(' ')
}

export function WeekBars({ days, goalKcal }: WeekBarsProps) {
  const maxKcal = Math.max(...days.map((d) => d.kcal), 0)
  // Scale so both the tallest bar and the goal line fit with headroom.
  const yMax = Math.max(maxKcal * 1.08, goalKcal * 1.15, 100)
  const scaleY = (v: number) => BASELINE - (v / yMax) * (BASELINE - TOP)

  const slot = W / days.length
  const barW = Math.min(30, slot - 14)
  const goalY = scaleY(goalKcal)

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      role="img"
      aria-label={weekSummary(days, goalKcal)}
    >
      {/* baseline */}
      <line
        x1={0}
        y1={BASELINE}
        x2={W}
        y2={BASELINE}
        stroke="var(--color-line)"
        strokeWidth={1}
      />

      {days.map((d, i) => {
        const x = i * slot + (slot - barW) / 2
        const cx = i * slot + slot / 2
        const h = Math.max(BASELINE - scaleY(d.kcal), 0)
        return (
          <g key={d.key}>
            {d.kcal > 0 ? (
              <path
                d={barPath(x, BASELINE - h, barW, h, 4)}
                fill="var(--color-accent)"
                opacity={d.isToday ? 1 : 0.4}
              />
            ) : (
              // unlogged / zero day — a 3px stub keeps the slot legible
              <path
                d={barPath(x, BASELINE - 3, barW, 3, 1.5)}
                fill="var(--color-line)"
              />
            )}
            {d.isToday && d.kcal > 0 && (
              <text
                x={cx}
                y={BASELINE - h - 6}
                textAnchor="middle"
                fontSize={10}
                fontWeight={600}
                fill="var(--color-ink)"
                className="tabular-nums"
              >
                {d.kcal.toLocaleString('en-US')}
              </text>
            )}
            <text
              x={cx}
              y={LABEL_Y}
              textAnchor="middle"
              fontSize={10}
              fontWeight={d.isToday ? 700 : 400}
              fill={d.isToday ? 'var(--color-accent)' : 'var(--color-ink-dim)'}
            >
              {d.label}
            </text>
          </g>
        )
      })}

      {/* goal reference line, above bars so it stays readable */}
      <line
        x1={0}
        y1={goalY}
        x2={W}
        y2={goalY}
        stroke="var(--color-ink-dim)"
        strokeWidth={1}
        strokeDasharray="3 4"
        opacity={0.7}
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
    </svg>
  )
}
