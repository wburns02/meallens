import {
  analyzerChainIds,
  analyzerSourceLabel,
  getAnalyzer,
} from '../../lib/analyzer'
import { SettingsRow, SettingsSection } from './SettingsSection'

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
          <span className="text-[0.9375rem] font-medium text-ink">
            {analyzerSourceLabel(analyzer.id)} first
          </span>
        </div>
        <p className="mt-1.5 pl-5 text-xs leading-relaxed text-ink-dim">
          Tries on-device Apple Intelligence (iOS 27+), then a local 3090
          vision model over Tailscale, then a demo model. You confirm every
          item before it logs. Photos leave the phone only on the Tailscale
          hop, and only to a machine you control.
        </p>
      </div>
      <SettingsRow>
        <span className="flex-1 text-[0.9375rem] text-ink">Tries</span>
        <span className="min-w-0 break-words font-mono text-[0.8125rem] text-ink-dim">
          {chain.join(' → ')}
        </span>
      </SettingsRow>
    </SettingsSection>
  )
}
