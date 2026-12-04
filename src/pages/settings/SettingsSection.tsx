import type { ReactNode } from 'react'
import { Card } from '../../components/ui/Card'

interface SettingsSectionProps {
  label: string
  /** Small element right-aligned with the label (e.g. a "Saved" flash). */
  trailing?: ReactNode
  children: ReactNode
}

/**
 * iOS-Settings-style section: a small dim label above a sectioned card.
 * Children render edge-to-edge inside the card with hairline dividers,
 * so rows can own their horizontal padding (and full-width tap targets).
 */
export function SettingsSection({
  label,
  trailing,
  children,
}: SettingsSectionProps) {
  return (
    <section>
      <div className="mb-2 flex min-h-4 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-1">
        <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-dim">
          {label}
        </h2>
        {trailing}
      </div>
      <Card className="overflow-hidden">
        <div className="-m-5 divide-y divide-line">{children}</div>
      </Card>
    </section>
  )
}

interface SettingsRowProps {
  children: ReactNode
  className?: string
}

/** A generous static row inside a SettingsSection. */
export function SettingsRow({ children, className = '' }: SettingsRowProps) {
  return (
    <div className={`flex min-h-[3.25rem] flex-wrap items-center gap-x-3 gap-y-1 px-5 ${className}`}>
      {children}
    </div>
  )
}
