import { useEffect, useRef, useState } from 'react'
import { Check, ChevronRight, Download, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../../lib/store'
import { toDateKey } from '../../lib/types'
import { SettingsSection } from './SettingsSection'

const isPremium = () => localStorage.getItem('meallens.premium') === 'true'

const ROW_BUTTON_CLASSES =
  'flex min-h-[3.25rem] w-full flex-wrap items-center gap-x-3 gap-y-1 px-5 text-left transition-colors hover:bg-card-raised/50 active:bg-card-raised'

export function DataCard() {
  const { logs, clearAll } = useStore()
  const navigate = useNavigate()
  const premium = isPremium()

  const [confirming, setConfirming] = useState(false)
  const [cleared, setCleared] = useState(false)
  const confirmTimer = useRef<number | undefined>(undefined)
  const clearedTimer = useRef<number | undefined>(undefined)

  useEffect(
    () => () => {
      window.clearTimeout(confirmTimer.current)
      window.clearTimeout(clearedTimer.current)
    },
    [],
  )

  const handleExport = () => {
    if (!premium) {
      navigate('/paywall')
      return
    }
    const payload = {
      app: 'MealLens',
      exportedAt: new Date().toISOString(),
      logs,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `meallens-export-${toDateKey(new Date())}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  const handleClear = () => {
    if (cleared) return
    if (!confirming) {
      setConfirming(true)
      confirmTimer.current = window.setTimeout(
        () => setConfirming(false),
        5000,
      )
      return
    }
    window.clearTimeout(confirmTimer.current)
    setConfirming(false)
    clearAll()
    setCleared(true)
    clearedTimer.current = window.setTimeout(() => setCleared(false), 2200)
  }

  return (
    <SettingsSection label="Data">
      <button type="button" onClick={handleExport} className={ROW_BUTTON_CLASSES}>
        <Download size={18} className="shrink-0 text-ink-dim" />
        <span className="flex-1 text-[0.9375rem] font-medium text-ink">
          Export data
        </span>
        {!premium && (
          <>
            <span className="rounded-full bg-carbs/15 px-2 py-0.5 text-[0.6875rem] font-semibold text-carbs">
              Premium
            </span>
            <ChevronRight size={16} className="shrink-0 text-ink-dim" />
          </>
        )}
      </button>

      <div>
        <button
          type="button"
          onClick={handleClear}
          aria-live="polite"
          className={ROW_BUTTON_CLASSES}
        >
          {cleared ? (
            <Check size={18} className="shrink-0 text-fat" />
          ) : (
            <Trash2 size={18} className="shrink-0 text-protein" />
          )}
          <span
            className={`flex-1 text-[0.9375rem] font-medium ${
              cleared ? 'text-fat' : 'text-protein'
            }`}
          >
            {cleared
              ? 'All data cleared'
              : confirming
                ? 'Tap again to confirm'
                : 'Clear all data'}
          </span>
        </button>
        {confirming && (
          <p className="px-5 pb-3 text-xs leading-relaxed text-ink-dim">
            This deletes every logged meal. Tap again to confirm.
          </p>
        )}
      </div>
    </SettingsSection>
  )
}
