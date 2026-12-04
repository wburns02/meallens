import { useEffect, useRef, useState } from 'react'
import { Check, Minus, Plus, type LucideIcon } from 'lucide-react'
import { useStore } from '../../lib/store'
import type { Goals } from '../../lib/types'
import { SettingsRow, SettingsSection } from './SettingsSection'

interface GoalField {
  key: keyof Goals
  label: string
  unit: string
  step: number
  min: number
  max: number
  valueClass: string
}

const FIELDS: readonly GoalField[] = [
  {
    key: 'calories',
    label: 'Calories',
    unit: 'kcal',
    step: 50,
    min: 1000,
    max: 6000,
    valueClass: 'text-accent-text',
  },
  {
    key: 'protein',
    label: 'Protein',
    unit: 'g',
    step: 5,
    min: 20,
    max: 400,
    valueClass: 'text-protein',
  },
  {
    key: 'carbs',
    label: 'Carbs',
    unit: 'g',
    step: 5,
    min: 20,
    max: 400,
    valueClass: 'text-carbs',
  },
  {
    key: 'fat',
    label: 'Fat',
    unit: 'g',
    step: 5,
    min: 20,
    max: 400,
    valueClass: 'text-fat',
  },
]

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

interface StepButtonProps {
  icon: LucideIcon
  ariaLabel: string
  disabled: boolean
  onPress: () => void
}

function StepButton({ icon: Icon, ariaLabel, disabled, onPress }: StepButtonProps) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onPress}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-card-raised text-ink transition-colors hover:border-ink-dim/40 active:bg-card disabled:pointer-events-none disabled:opacity-30"
    >
      <Icon size={18} strokeWidth={2.25} />
    </button>
  )
}

export function GoalsCard() {
  const { goals, updateGoals } = useStore()
  const [saved, setSaved] = useState(false)
  const savedTimer = useRef<number | undefined>(undefined)

  useEffect(
    () => () => {
      window.clearTimeout(savedTimer.current)
    },
    [],
  )

  const adjust = (field: GoalField, direction: 1 | -1) => {
    const next = clamp(
      goals[field.key] + direction * field.step,
      field.min,
      field.max,
    )
    if (next === goals[field.key]) return
    updateGoals({ ...goals, [field.key]: next })
    setSaved(true)
    window.clearTimeout(savedTimer.current)
    savedTimer.current = window.setTimeout(() => setSaved(false), 1400)
  }

  const macroKcal =
    goals.protein * 4 + goals.carbs * 4 + goals.fat * 9
  const deviates =
    Math.abs(macroKcal - goals.calories) > goals.calories * 0.15

  return (
    <SettingsSection
      label="Daily goals"
      trailing={
        <span
          aria-hidden={!saved}
          className={`flex items-center gap-1 text-xs font-medium text-fat transition-opacity duration-300 ${
            saved ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <Check size={13} strokeWidth={2.5} />
          Saved
        </span>
      }
    >
      {FIELDS.map((field) => (
        <SettingsRow key={field.key} className="py-2">
          <span className="flex-1 text-[0.9375rem] font-medium text-ink">
            {field.label}
          </span>
          <div className="flex items-center gap-1.5">
            <StepButton
              icon={Minus}
              ariaLabel={`Decrease ${field.label.toLowerCase()} goal`}
              disabled={goals[field.key] <= field.min}
              onPress={() => adjust(field, -1)}
            />
            <span className="min-w-[4.75rem] whitespace-nowrap text-center tabular-nums">
              <span className={`text-[1.0625rem] font-semibold ${field.valueClass}`}>
                {goals[field.key]}
              </span>
              <span className="ml-1 text-xs text-ink-dim">{field.unit}</span>
            </span>
            <StepButton
              icon={Plus}
              ariaLabel={`Increase ${field.label.toLowerCase()} goal`}
              disabled={goals[field.key] >= field.max}
              onPress={() => adjust(field, 1)}
            />
          </div>
        </SettingsRow>
      ))}
      <p
        className={`px-5 py-3 text-xs leading-relaxed transition-colors ${
          deviates ? 'text-accent-text' : 'text-ink-dim'
        }`}
      >
        P/C/F adds up to ~<span className="tabular-nums">{macroKcal}</span>{' '}
        kcal
        {deviates && ' (a fair bit off your calorie goal)'}
      </p>
    </SettingsSection>
  )
}
