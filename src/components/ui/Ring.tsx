interface RingProps {
  value: number
  max: number
  /** Any CSS color, e.g. `var(--color-protein)`. */
  color: string
  /** Outer diameter in px. */
  size?: number
  strokeWidth?: number
  /** Center label; defaults to the raw value. */
  label?: string
  /** Small dim line under the label. */
  sublabel?: string
}

export function Ring({
  value,
  max,
  color,
  size = 96,
  strokeWidth = 8,
  label,
  sublabel,
}: RingProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const progress = max > 0 ? Math.min(value / max, 1) : 0
  const center = size / 2

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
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
          style={{ fontSize: size / 4.5 }}
        >
          {label ?? Math.round(value)}
        </span>
        {sublabel ? (
          <span
            className="mt-0.5 leading-none text-ink-dim"
            style={{ fontSize: Math.max(size / 9, 10) }}
          >
            {sublabel}
          </span>
        ) : null}
      </div>
    </div>
  )
}
