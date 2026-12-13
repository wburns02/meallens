import { Star } from 'lucide-react'
import { isAndroid } from '../../lib/platform'
import { SettingsSection } from './SettingsSection'

const APP_VERSION = '0.1.0'
// Matches versionName in android/app/build.gradle (store-facing version).
const ANDROID_APP_VERSION = '1.0.0'

export function AboutCard() {
  const android = isAndroid()
  return (
    <SettingsSection label="About">
      <div className="px-5 py-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[15px] font-medium text-ink">MealLens</span>
          <span className="text-[13px] text-ink-dim tabular-nums">
            {android ? ANDROID_APP_VERSION : APP_VERSION}
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-ink-dim">
          {android
            ? 'On-device first, private vision server fallback'
            : 'Made for iPhone · on-device first, local 3090 fallback'}
        </p>
      </div>
      {android ? null : (
        <button
          type="button"
          className="flex min-h-[52px] w-full cursor-default items-center gap-3 px-5 text-left"
        >
          <Star size={18} className="shrink-0 text-accent/50" />
          <span className="flex-1 text-[15px] font-medium text-accent/50">
            Rate MealLens
          </span>
        </button>
      )}
    </SettingsSection>
  )
}
