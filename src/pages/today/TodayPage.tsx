import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Camera, Check, Flame, ImagePlus, TriangleAlert } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { hapticSuccess, hapticTap } from '../../lib/haptics'
import { useStore } from '../../lib/store'
import { consumeInterruptedPhoto } from '../../lib/crashLog'
import { dayTotals, type Meal } from '../../lib/types'
import { AnalyzeSheet } from './AnalyzeSheet'
import { CalorieHero } from './CalorieHero'
import { EmptyState } from './EmptyState'
import { MealCard } from './MealCard'

export function TodayPage() {
  const { todayLog, goals, streak, addMeal, deleteMeal, confirmMeal } = useStore()
  const totals = dayTotals(todayLog)

  const cameraInput = useRef<HTMLInputElement>(null)
  const libraryInput = useRef<HTMLInputElement>(null)
  const [photoFile, setPhotoFile] = useState<File | null>(null)

  const [toastVisible, setToastVisible] = useState(false)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current)
    },
    [],
  )

  // iOS can kill the web process mid-photo; Capacitor then reloads the app.
  // Say so instead of leaving the user wondering where the sheet went.
  const [restartNotice, setRestartNotice] = useState(() => consumeInterruptedPhoto())
  useEffect(() => {
    if (!restartNotice) return
    const t = setTimeout(() => setRestartNotice(false), 6000)
    return () => clearTimeout(t)
  }, [restartNotice])

  const handlePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    // Reset so picking the same photo again still fires change.
    e.target.value = ''
    if (file) setPhotoFile(file)
  }

  const handleLogged = (meal: Meal) => {
    addMeal(meal)
    setPhotoFile(null)
    setToastVisible(true)
    hapticSuccess()
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToastVisible(false), 2200)
  }

  const openCamera = () => {
    hapticTap()
    cameraInput.current?.click()
  }

  const openLibrary = () => {
    hapticTap()
    libraryInput.current?.click()
  }

  const meals = [...todayLog.meals].sort((a, b) => b.timestamp - a.timestamp)
  const streakHot = streak >= 2

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex items-center gap-2">
          <img
            src="/brand/emblem-192.png"
            alt=""
            width={28}
            height={28}
            className="rounded-lg"
          />
          <h1 className="text-sm font-semibold uppercase tracking-[0.2em] text-accent-text [font-variant-caps:small-caps]">
            MealLens
          </h1>
        </div>
        <span
          className={`tabular-nums inline-flex min-h-[2.75rem] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
            streakHot
              ? 'border-accent/30 bg-accent/10 text-accent-text'
              : 'border-line bg-card text-ink-dim'
          }`}
        >
          <Flame size={13} aria-hidden />
          {streak > 0 ? `${streak} day streak` : 'Start a streak'}
        </span>
      </header>

      <CalorieHero totals={totals} goals={goals} />

      <div className="space-y-2.5">
        <Button full onClick={openCamera} className="min-h-11 py-4">
          <Camera size={19} aria-hidden />
          Snap a meal
        </Button>
        <Button variant="secondary" full onClick={openLibrary} className="min-h-11">
          <ImagePlus size={16} aria-hidden />
          Add from library
        </Button>
        <input
          ref={cameraInput}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handlePick}
          className="hidden"
          aria-hidden
          tabIndex={-1}
        />
        <input
          ref={libraryInput}
          type="file"
          accept="image/*"
          onChange={handlePick}
          className="hidden"
          aria-hidden
          tabIndex={-1}
        />
      </div>

      {meals.length === 0 ? (
        <EmptyState />
      ) : (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-ink-dim">
            Today&rsquo;s meals
          </h2>
          {meals.map((meal) => (
            <MealCard
              key={meal.id}
              meal={meal}
              onDelete={() => deleteMeal(todayLog.date, meal.id)}
              onConfirm={() => confirmMeal(todayLog.date, meal.id)}
            />
          ))}
        </section>
      )}

      {photoFile ? (
        <AnalyzeSheet
          file={photoFile}
          onLog={handleLogged}
          onDiscard={() => setPhotoFile(null)}
        />
      ) : null}

      {restartNotice && !toastVisible ? (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-30 flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-2xl border border-line bg-card-raised px-4 py-2.5 text-sm font-medium text-ink shadow-lg shadow-accent-ink/25"
        >
          <TriangleAlert size={15} className="shrink-0 text-accent-text" aria-hidden />
          MealLens restarted while reading that photo. Try it again.
        </div>
      ) : null}

      {toastVisible ? (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-line bg-card-raised px-4 py-2.5 text-sm font-medium text-ink shadow-lg shadow-accent-ink/25"
          style={{ animation: 'ml-toast-in 240ms cubic-bezier(0.32, 0.72, 0.36, 1) both' }}
        >
          <style>{`@keyframes ml-toast-in { from { opacity: 0; transform: translate(-50%, 10px) } to { opacity: 1; transform: translate(-50%, 0) } }`}</style>
          <Check size={15} className="text-accent-text" aria-hidden />
          Meal logged
        </div>
      ) : null}
    </div>
  )
}
