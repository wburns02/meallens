import { useEffect, useState } from 'react'
import { Loader2, Plus, TriangleAlert, X } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import {
  AnalyzerUnavailableError,
  analyzerSourceLabel,
  getAnalyzer,
} from '../../lib/analyzer'
import { pushBackHandler } from '../../lib/androidBack'
import { isAndroid } from '../../lib/platform'
import type { FoodItem, Meal } from '../../lib/types'

interface AnalyzeSheetProps {
  file: File
  onLog: (meal: Meal) => void
  onDiscard: () => void
}

type Phase = 'analyzing' | 'ready' | 'error'

interface DraftItem {
  id: string
  name: string
  emoji?: string
  /** Raw text so the kcal field can be cleared while typing. */
  caloriesText: string
  protein: number
  carbs: number
  fat: number
  confidence: number
  manual: boolean
}

function draftCalories(d: DraftItem): number {
  const n = Number.parseInt(d.caloriesText, 10)
  return Number.isFinite(n) && n > 0 ? n : 0
}

function toDraft(item: FoodItem): DraftItem {
  return {
    id: item.id,
    name: item.name,
    ...(item.emoji ? { emoji: item.emoji } : {}),
    caloriesText: String(Math.round(item.calories)),
    protein: item.protein,
    carbs: item.carbs,
    fat: item.fat,
    confidence: item.confidence,
    manual: false,
  }
}

/** Fallback decode path for older WebKit: FileReader → dataURL → Image. */
function decodeViaFileReader(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('could not read photo'))
    reader.onload = () => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('could not decode photo'))
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

/** Draw the photo to a canvas capped at 640px on the long edge → jpeg 0.7 dataURL. */
async function downscaleToDataUrl(file: File): Promise<string> {
  let source: ImageBitmap | HTMLImageElement
  try {
    source = await createImageBitmap(file)
  } catch {
    source = await decodeViaFileReader(file)
  }
  const isBitmap =
    typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap
  try {
    const sw = isBitmap
      ? (source as ImageBitmap).width
      : (source as HTMLImageElement).naturalWidth
    const sh = isBitmap
      ? (source as ImageBitmap).height
      : (source as HTMLImageElement).naturalHeight
    const long = Math.max(sw, sh)
    if (long === 0) throw new Error('empty image')
    const scale = Math.min(1, 640 / long)
    const w = Math.max(1, Math.round(sw * scale))
    const h = Math.max(1, Math.round(sh * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('canvas 2d unavailable')
    ctx.drawImage(source, 0, 0, w, h)
    return canvas.toDataURL('image/jpeg', 0.7)
  } finally {
    if (isBitmap) (source as ImageBitmap).close()
  }
}

async function fileToAnalyzeBlob(file: File): Promise<Blob> {
  try {
    const dataUrl = await downscaleToDataUrl(file)
    const res = await fetch(dataUrl)
    return await res.blob()
  } catch {
    // Server can still convert HEIC; send the original if canvas decode fails.
    return file
  }
}

const KEYFRAMES = `
@keyframes ml-fade-in { from { opacity: 0 } to { opacity: 1 } }
@keyframes ml-slide-up { from { transform: translateY(32px); opacity: 0 } to { transform: translateY(0); opacity: 1 } }
@keyframes ml-scan { 0% { top: -18% } 100% { top: 108% } }
`

const ANDROID_SERVER_ERROR =
  'The analysis server did not respond. Check your connection and try again. Nothing was logged.'

function analysisErrorText(err: unknown): string {
  if (!(err instanceof AnalyzerUnavailableError)) {
    return 'Something went wrong while analyzing the photo.'
  }
  return isAndroid()
    ? ANDROID_SERVER_ERROR
    : 'No analyzer answered. On-device Apple Intelligence is only on iOS 27+, and the Tailscale 3090 hop did not respond.'
}

export function AnalyzeSheet({ file, onLog, onDiscard }: AnalyzeSheetProps) {
  const [phase, setPhase] = useState<Phase>('analyzing')
  const [errorMsg, setErrorMsg] = useState('')
  const [drafts, setDrafts] = useState<DraftItem[]>([])
  const [attempt, setAttempt] = useState(0)
  const [logging, setLogging] = useState(false)
  const [usedModelId, setUsedModelId] = useState<string | null>(null)

  // StrictMode-safe preview URL: created in an effect so the simulated
  // remount revokes its own URL and mints a fresh one.
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  // Lock body scroll while the sheet is open.
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  // Hardware back dismisses the sheet like Discard does. Mid-log it is
  // swallowed instead, matching the disabled Discard button.
  useEffect(
    () =>
      pushBackHandler(() => {
        if (!logging) onDiscard()
      }),
    [logging, onDiscard],
  )

  useEffect(() => {
    let cancelled = false
    setPhase('analyzing')
    fileToAnalyzeBlob(file)
      .then((blob) => getAnalyzer().analyze(blob))
      .then((result) => {
        if (cancelled) return
        setUsedModelId(result.modelId)
        setDrafts(result.items.map(toDraft))
        setPhase('ready')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setErrorMsg(analysisErrorText(err))
        setPhase('error')
      })
    return () => {
      cancelled = true
    }
  }, [file, attempt])

  const updateDraft = (id: string, patch: Partial<DraftItem>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)))
  }

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id))
  }

  const addBlankDraft = () => {
    setDrafts((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: '',
        caloriesText: '',
        protein: 0,
        carbs: 0,
        fat: 0,
        confidence: 1,
        manual: true,
      },
    ])
  }

  const keptDrafts = drafts.filter(
    (d) => d.name.trim().length > 0 || draftCalories(d) > 0,
  )
  const totals = keptDrafts.reduce(
    (acc, d) => ({
      calories: acc.calories + draftCalories(d),
      protein: acc.protein + d.protein,
      carbs: acc.carbs + d.carbs,
      fat: acc.fat + d.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  )

  const handleLog = async () => {
    if (phase !== 'ready' || keptDrafts.length === 0 || logging) return
    setLogging(true)
    let photoDataUrl: string | undefined
    try {
      photoDataUrl = await downscaleToDataUrl(file)
    } catch {
      // Photo failed to downscale — log the meal without it.
    }
    const items: FoodItem[] = keptDrafts.map((d) => ({
      id: d.id,
      name: d.name.trim() || 'Unnamed item',
      ...(d.emoji ? { emoji: d.emoji } : {}),
      calories: draftCalories(d),
      protein: d.protein,
      carbs: d.carbs,
      fat: d.fat,
      confidence: d.confidence,
    }))
    onLog({
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      ...(photoDataUrl ? { photoDataUrl } : {}),
      items,
    })
  }

  return (
    <div className="fixed inset-0 z-50">
      <style>{KEYFRAMES}</style>
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
        style={{ animation: 'ml-fade-in 200ms ease-out both' }}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Analyze meal photo"
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] w-full max-w-[480px] flex-col rounded-t-3xl border-t border-line bg-card shadow-[0_-16px_48px_rgba(0,0,0,0.5)]"
        style={{ animation: 'ml-slide-up 280ms cubic-bezier(0.32, 0.72, 0.36, 1) both' }}
      >
        <div className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-line" aria-hidden />

        <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-4 pt-4">
          {/* Photo preview */}
          <div className="relative h-44 w-full overflow-hidden rounded-2xl border border-line bg-card-raised">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Meal photo"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full bg-black" aria-hidden />
            )}
            {phase === 'analyzing' ? (
              <div className="absolute inset-0 bg-bg/35">
                <div
                  className="absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-accent/45 to-transparent"
                  style={{ animation: 'ml-scan 1.4s ease-in-out infinite' }}
                />
              </div>
            ) : null}
          </div>

          {phase === 'analyzing' ? (
            <div className="flex items-center justify-center gap-2 py-4 text-sm text-ink-dim">
              <Loader2 size={16} className="animate-spin text-accent" />
              <span>Analyzing…</span>
            </div>
          ) : null}

          {phase === 'error' ? (
            <div className="space-y-4 rounded-2xl border border-protein/30 bg-protein/10 p-5 text-center">
              <TriangleAlert size={22} className="mx-auto text-protein" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-ink">Analysis failed</p>
                <p className="text-sm text-ink-dim">{errorMsg}</p>
              </div>
              <Button
                variant="secondary"
                full
                onClick={() => setAttempt((n) => n + 1)}
              >
                Try again
              </Button>
            </div>
          ) : null}

          {phase === 'ready' ? (
            <div className="space-y-2.5">
              <p className="text-xs font-medium uppercase tracking-widest text-ink-dim">
                Detected items
                {usedModelId ? ` · ${analyzerSourceLabel(usedModelId)}` : ''}
              </p>
              {drafts.length === 0 ? (
                <p className="py-2 text-sm text-ink-dim">
                  No items yet — add one below.
                </p>
              ) : null}
              <ul className="space-y-2.5">
                {drafts.map((d) => (
                  <li
                    key={d.id}
                    className="rounded-xl border border-line bg-card-raised p-3"
                  >
                    <div className="flex items-center gap-2">
                      {d.emoji ? (
                        <span className="shrink-0 text-lg" aria-hidden>
                          {d.emoji}
                        </span>
                      ) : null}
                      <input
                        type="text"
                        value={d.name}
                        placeholder="Item name"
                        autoFocus={d.manual && d.name === ''}
                        onChange={(e) => updateDraft(d.id, { name: e.target.value })}
                        className="min-w-0 flex-1 rounded-lg border border-transparent bg-bg/50 px-2.5 py-1.5 text-sm font-medium text-ink placeholder:text-ink-dim/50 transition-colors focus:border-accent/60 focus:outline-none"
                        aria-label="Item name"
                      />
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={d.caloriesText}
                        placeholder="0"
                        onChange={(e) =>
                          updateDraft(d.id, { caloriesText: e.target.value })
                        }
                        className="tabular-nums w-16 shrink-0 rounded-lg border border-transparent bg-bg/50 px-2 py-1.5 text-right text-sm font-medium text-ink placeholder:text-ink-dim/50 transition-colors focus:border-accent/60 focus:outline-none"
                        aria-label="Calories"
                      />
                      <span className="shrink-0 text-[11px] text-ink-dim">kcal</span>
                      <button
                        type="button"
                        onClick={() => removeDraft(d.id)}
                        aria-label={`Remove ${d.name || 'item'}`}
                        className="-mr-1 shrink-0 rounded-lg p-1.5 text-ink-dim/60 transition-colors hover:bg-card hover:text-ink active:bg-card"
                      >
                        <X size={15} />
                      </button>
                    </div>
                    <div className="tabular-nums mt-2 flex items-center gap-3 pl-1 text-xs">
                      <span className="text-protein">P {Math.round(d.protein)}g</span>
                      <span className="text-carbs">C {Math.round(d.carbs)}g</span>
                      <span className="text-fat">F {Math.round(d.fat)}g</span>
                      {!d.manual ? (
                        <span className="ml-auto text-ink-dim/60">
                          {Math.round(d.confidence * 100)}% sure
                        </span>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={addBlankDraft}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line py-2.5 text-sm font-medium text-ink-dim transition-colors hover:border-ink-dim/40 hover:text-ink active:bg-card-raised"
              >
                <Plus size={15} />
                Add item
              </button>
            </div>
          ) : null}
        </div>

        {/* Pinned footer: running total + actions */}
        <div className="shrink-0 border-t border-line bg-card-raised px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          {phase === 'ready' ? (
            <div className="mb-3 flex items-baseline justify-between">
              <span className="text-xs font-medium uppercase tracking-widest text-ink-dim">
                Total
              </span>
              <div className="flex items-baseline gap-3">
                <span className="tabular-nums text-xs text-ink-dim">
                  P {Math.round(totals.protein)} · C {Math.round(totals.carbs)} · F{' '}
                  {Math.round(totals.fat)}
                </span>
                <span className="tabular-nums text-lg font-bold text-accent">
                  {totals.calories.toLocaleString()} kcal
                </span>
              </div>
            </div>
          ) : null}
          <div className="flex gap-3">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={onDiscard}
              disabled={logging}
            >
              Discard
            </Button>
            <Button
              className="flex-[1.6]"
              onClick={() => void handleLog()}
              disabled={phase !== 'ready' || keptDrafts.length === 0 || logging}
            >
              {logging ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Logging…
                </>
              ) : (
                'Log meal'
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
