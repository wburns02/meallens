import { SettingsRow, SettingsSection } from './SettingsSection'

const APP_VERSION = '0.1.0'

export function AboutCard() {
  return (
    <SettingsSection label="About">
      <SettingsRow className="justify-between py-2.5">
        <span className="text-[0.9375rem] font-medium text-ink">MealLens</span>
        <span className="text-[0.8125rem] text-ink-dim tabular-nums">
          {APP_VERSION}
        </span>
      </SettingsRow>
      <SettingsRow className="py-2.5">
        <p className="min-w-0 flex-1 text-xs leading-relaxed text-ink-dim">
          Made for iPhone. Your meals stay on this device.
        </p>
      </SettingsRow>
    </SettingsSection>
  )
}
