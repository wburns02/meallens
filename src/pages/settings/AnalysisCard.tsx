import { ChevronDown } from 'lucide-react'
import {
  analyzerChainIds,
  analyzerSourceLabel,
  getAnalyzer,
} from '../../lib/analyzer'
import { SettingsSection } from './SettingsSection'

/**
 * Plain-language name for the active analyzer. The cloud backend's own label
 * names hardware and a network path, which belongs under Technical details.
 */
function activeLabel(id: string): string {
  if (id === 'cloud-v1' || id === 'local-vl-v1') return 'Private cloud model'
  return analyzerSourceLabel(id)
}

/** Jargon for the closed-by-default Technical details disclosure only. */
const TECHNICAL_NOTE =
  'Tries on-device Apple Intelligence (iOS 27+), then a local 3090 vision model over Tailscale, then a demo model. Photos leave the phone only on the Tailscale hop, and only to a machine you control.'

export function AnalysisCard() {
  const analyzer = getAnalyzer()
  const chain = analyzerChainIds()

  return (
    <SettingsSection label="Analysis">
      <div className="px-5 py-4">
        <p className="text-[0.9375rem] font-medium text-ink">
          Photos are read on your iPhone first
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-dim">
          MealLens uses Apple Intelligence on this phone when it is available.
          If it is not, it can use a private cloud model, and if that is not
          reachable it falls back to a demo estimate. You review every item
          before anything is logged.
        </p>
        <div className="mt-3 flex items-center gap-2.5">
          <span
            aria-hidden
            className="h-2.5 w-2.5 shrink-0 rounded-full bg-fat shadow-[0_0_8px_rgba(123,168,143,0.55)]"
          />
          <span className="min-w-0 break-words text-[0.8125rem] font-medium text-ink">
            Active: {activeLabel(analyzer.id)}
          </span>
        </div>
      </div>
      <details className="group">
        <summary className="flex min-h-[2.75rem] cursor-pointer list-none items-center justify-between gap-3 px-5 text-[0.9375rem] text-ink [&::-webkit-details-marker]:hidden">
          Technical details
          <ChevronDown
            size={16}
            aria-hidden
            className="shrink-0 text-ink-dim transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="px-5 pb-4">
          <p className="text-xs leading-relaxed text-ink-dim">{TECHNICAL_NOTE}</p>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[0.9375rem] text-ink">Tries</span>
            <span className="min-w-0 break-words font-mono text-[0.8125rem] text-ink-dim">
              {chain.join(' → ')}
            </span>
          </div>
        </div>
      </details>
    </SettingsSection>
  )
}
