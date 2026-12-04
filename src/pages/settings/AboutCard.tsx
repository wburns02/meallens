import { Star } from 'lucide-react'
import { SettingsSection } from './SettingsSection'

const APP_VERSION = '0.1.0'

export function AboutCard() {
  return (
    <SettingsSection label="About">
      <div className="px-5 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="text-[0.9375rem] font-medium text-ink">MealLens</span>
          <span className="text-[0.8125rem] text-ink-dim tabular-nums">
            {APP_VERSION}
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-ink-dim">
          Made for iPhone · on-device first, local 3090 fallback
        </p>
      </div>
      <button
        type="button"
        className="flex min-h-[3.25rem] w-full cursor-default items-center gap-3 px-5 text-left"
      >
        <Star size={18} className="shrink-0 text-accent-text/50" />
        <span className="flex-1 text-[0.9375rem] font-medium text-accent-text/50">
          Rate MealLens
        </span>
      </button>
    </SettingsSection>
  )
}
