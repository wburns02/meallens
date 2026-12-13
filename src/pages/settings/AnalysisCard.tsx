import {
  analyzerChainIds,
  analyzerSourceLabel,
  getAnalyzer,
} from '../../lib/analyzer'
import { isAndroid } from '../../lib/platform'
import { SettingsRow, SettingsSection } from './SettingsSection'

const ANDROID_COPY =
  'Photos are sent over an encrypted private connection to a vision model that estimates nutrition. You confirm every item before it logs. If the server cannot be reached you see an error and nothing is logged.'

const WEB_COPY =
  'Tries on-device Apple Intelligence (iOS 27+), then a local 3090 vision model over Tailscale, then a demo model. You confirm every item before it logs. Photos leave the phone only on the Tailscale hop, and only to a machine you control.'

export function AnalysisCard() {
  const analyzer = getAnalyzer()
  const chain = analyzerChainIds()

  return (
    <SettingsSection label="Analysis">
      <div className="px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="h-2.5 w-2.5 shrink-0 rounded-full bg-fat shadow-[0_0_8px_rgba(123,168,143,0.55)]"
          />
          <span className="text-[15px] font-medium text-ink">
            {isAndroid()
              ? 'Private vision server'
              : `${analyzerSourceLabel(analyzer.id)} first`}
          </span>
        </div>
        <p className="mt-1.5 pl-5 text-xs leading-relaxed text-ink-dim">
          {isAndroid() ? ANDROID_COPY : WEB_COPY}
        </p>
      </div>
      {!isAndroid() && (
        <SettingsRow>
          <span className="flex-1 text-[15px] text-ink">Tries</span>
          <span className="font-mono text-[13px] text-ink-dim">
            {chain.join(' → ')}
          </span>
        </SettingsRow>
      )}
    </SettingsSection>
  )
}
