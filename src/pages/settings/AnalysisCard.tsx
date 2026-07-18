import { analyzerSourceLabel, getAnalyzer } from '../../lib/analyzer'
import { SettingsRow, SettingsSection } from './SettingsSection'

export function AnalysisCard() {
  const analyzer = getAnalyzer()

  return (
    <SettingsSection label="Analysis">
      <div className="px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="h-2.5 w-2.5 shrink-0 rounded-full bg-fat shadow-[0_0_8px_rgba(123,168,143,0.55)]"
          />
          <span className="text-[15px] font-medium text-ink">
            {analyzerSourceLabel(analyzer.id)}
          </span>
        </div>
        <p className="mt-1.5 pl-5 text-xs leading-relaxed text-ink-dim">
          On iPhone, analysis runs on-device with Apple Intelligence. Your
          photos never leave the phone.
        </p>
      </div>
      <SettingsRow>
        <span className="flex-1 text-[15px] text-ink">Model</span>
        <span className="font-mono text-[13px] text-ink-dim">
          {analyzer.id}
        </span>
      </SettingsRow>
    </SettingsSection>
  )
}
