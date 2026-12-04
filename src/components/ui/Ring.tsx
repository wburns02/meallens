/** Root font size in px. Every rem in the app is relative to this. */
const PX_PER_REM = 16

interface RingProps {
  value: number
  max: number
  /** Any CSS color, e.g. `var(--color-protein)`. */
  color: string
  /**
   * Design diameter in px at the 16 px root. Rendered in rem so the ring
   * grows with Dynamic Type, and capped at its column width.
   */
  size?: number
  strokeWidth?: number
  /** Center label; defaults to the raw value. */
  label?: string
  /** Small dim line under the label. */
  sublabel?: string
  /** Accessible name. When set, the ring is exposed as a single image with this name. */
  ariaLabel?: string
}

export function Ring({
  value,
  max,
  color,
  size = 96,
  strokeWidth = 8,
  label,
  sublabel,
  ariaLabel,
}: RingProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const progress = max > 0 ? Math.min(value / max, 1) : 0
  const center = size / 2

  return (
    <div
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      className="relative inline-flex items-center justify-center"
      style={{
        width: `min(${size / PX_PER_REM}rem, 100%)`,
        aspectRatio: '1 / 1',
      }}
    >
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        style={{ width: '100%', height: 'auto' }}
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="var(--color-line)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
          className="transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="tabular-nums font-semibold leading-none text-ink"
          style={{ fontSize: `${size / 4.5 / PX_PER_REM}rem` }}
        >
          {label ?? Math.round(value)}
        </span>
        {sublabel ? (
          <span
            className="mt-0.5 leading-none text-ink-dim"
            style={{ fontSize: `${Math.max(size / 9, 11) / PX_PER_REM}rem` }}
          >
            {sublabel}
          </span>
        ) : null}
      </div>
    </div>
  )
}
