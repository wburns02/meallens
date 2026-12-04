import { useRef, useState, type KeyboardEvent } from 'react'
import {
  getThemeChoice,
  setThemeChoice,
  type ThemeChoice,
} from '../../lib/theme'
import { SettingsRow, SettingsSection } from './SettingsSection'

const OPTIONS: readonly { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

/** Arrow keys move through the group, as the WAI-ARIA radio pattern expects. */
const ARROW_STEP: Record<string, number | undefined> = {
  ArrowLeft: -1,
  ArrowUp: -1,
  ArrowRight: 1,
  ArrowDown: 1,
}

/** Appearance override. Selecting an option applies it immediately. */
export function AppearanceCard() {
  const [choice, setChoice] = useState<ThemeChoice>(getThemeChoice)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  function select(index: number) {
    const next = OPTIONS[index].value
    setThemeChoice(next)
    setChoice(next)
    buttons.current[index]?.focus()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = ARROW_STEP[event.key]
    if (step === undefined) return
    event.preventDefault()
    const current = OPTIONS.findIndex((option) => option.value === choice)
    select((current + step + OPTIONS.length) % OPTIONS.length)
  }

  return (
    <SettingsSection label="Appearance">
      <SettingsRow>
        <div
          role="radiogroup"
          aria-label="Appearance"
          onKeyDown={onKeyDown}
          className="flex w-full gap-1 rounded-xl bg-card-raised p-1"
        >
          {OPTIONS.map((option, index) => {
            const checked = option.value === choice
            return (
              <button
                key={option.value}
                ref={(el) => {
                  buttons.current[index] = el
                }}
                type="button"
                role="radio"
                aria-checked={checked}
                tabIndex={checked ? 0 : -1}
                onClick={() => select(index)}
                className={`flex min-h-11 flex-1 items-center justify-center rounded-lg text-[0.9375rem] transition-colors ${
                  checked
                    ? 'bg-accent font-semibold text-accent-ink'
                    : 'text-ink-dim hover:text-ink'
                }`}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      </SettingsRow>
    </SettingsSection>
  )
}
