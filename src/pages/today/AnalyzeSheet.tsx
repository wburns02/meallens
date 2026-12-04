import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import {
  CircleCheck,
  CircleQuestionMark,
  History,
  Loader2,
  Plus,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { getAnalyzer } from '../../lib/analyzer'
import { markPhotoInFlight } from '../../lib/crashLog'
import { hapticSuccess } from '../../lib/haptics'
import {
  confidenceLabel,
  PORTION_STEPS,
  scaleItem,
} from '../../lib/portion'
import { recallPortion, rememberPortion } from '../../lib/portionMemory'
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
  /** Macros shown and logged: the analyzer values scaled by the portion. */
  protein: number
  carbs: number
  fat: number
  /** Analyzer values at 1x. Never rewritten after analysis, so steps never compound. */
  baseCalories: number
  baseProtein: number
  baseCarbs: number
  baseFat: number
  /** Selected portion step. null for manual items and once the kcal field is typed over. */
  portion: number | null
  /** The step remembered for this food from an earlier log. null when none. */
  usual: number | null
  confidence: number
  manual: boolean
}

/** Labels for PORTION_STEPS; the values themselves come from the helper. */
const PORTION_LABELS: Record<number, string> = {
  0.5: '½',
  0.75: '¾',
  1: '1×',
  1.25: '1¼',
  1.5: '1½',
  2: '2×',
}

type ConfidenceText = ReturnType<typeof confidenceLabel>

const CONFIDENCE_ICON: Record<ConfidenceText, LucideIcon> = {
  'Looks right': CircleCheck,
  'Worth a check': TriangleAlert,
  'Best guess': CircleQuestionMark,
}

/** Plain-language source for the detected-items heading. No hardware names in this sheet. */
function sourceNote(modelId: string): string | null {
  switch (modelId) {
    case 'apple-fm-v1':
    case 'apple-mac-v1':
      return 'On device'
    case 'cloud-v1':
    case 'local-vl-v1':
      return 'Cloud'
    case 'mock-v1':
      return 'Demo model'
    default:
      return null
  }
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
    baseCalories: item.calories,
    baseProtein: item.protein,
    baseCarbs: item.carbs,
    baseFat: item.fat,
    portion: 1,
    usual: null,
    confidence: item.confidence,
    manual: false,
  }
}

/** Analyzer item → draft, starting at the portion remembered for this food (if any). */
function toAnalyzedDraft(item: FoodItem): DraftItem {
  const draft = toDraft(item)
  const usual = recallPortion(item.name)
  if (usual === null) return draft
  return { ...applyPortion(draft, usual), usual }
}

/** Apply a portion step to a draft, always recomputed from the 1x base values. */
function applyPortion(d: DraftItem, step: number): DraftItem {
  const scaled = scaleItem(
    {
      calories: d.baseCalories,
      protein: d.baseProtein,
      carbs: d.baseCarbs,
      fat: d.baseFat,
    },
    step,
  )
  return {
    ...d,
    portion: step,
    caloriesText: String(scaled.calories),
    protein: scaled.protein,
    carbs: scaled.carbs,
    fat: scaled.fat,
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

/** crypto.randomUUID needs iOS 15.4+ and a secure context; fall back if missing. */
function newId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID()
    }
  } catch {
    /* fall through */
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

interface PreparedPhoto {
  /** ~1024px jpeg for the on-screen preview (never the full-size original). */
  preview: string
  /** 640px jpeg 0.7: sent to the analyzer and stored with the meal. */
  thumb: string
}

/** Draw `source` onto a fresh canvas capped at `maxEdge`, return it. */
function drawScaled(
  source: CanvasImageSource,
  sw: number,
  sh: number,
  maxEdge: number,
): HTMLCanvasElement {
  const scale = Math.min(1, maxEdge / Math.max(sw, sh))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(sw * scale))
  canvas.height = Math.max(1, Math.round(sh * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas 2d unavailable')
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** Release a canvas backing store now instead of waiting for GC (iOS caps canvas memory). */
function freeCanvas(c: HTMLCanvasElement | null) {
  if (!c) return
  c.width = 0
  c.height = 0
}

/**
 * Decode the photo exactly once, then derive the preview and the thumbnail
 * from small canvases. A 48MP iPhone photo is ~190MB decoded; decoding it
 * three times (preview, analyze, save) got the iOS web process killed.
 */
async function preparePhoto(file: File): Promise<PreparedPhoto> {
  let source: ImageBitmap | HTMLImageElement
  try {
    source = await createImageBitmap(file)
  } catch {
    source = await decodeViaFileReader(file)
  }
  const isBitmap =
    typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap
  let big: HTMLCanvasElement | null = null
  let small: HTMLCanvasElement | null = null
  try {
    const sw = isBitmap
      ? (source as ImageBitmap).width
      : (source as HTMLImageElement).naturalWidth
    const sh = isBitmap
      ? (source as ImageBitmap).height
      : (source as HTMLImageElement).naturalHeight
    if (Math.max(sw, sh) === 0) throw new Error('empty image')
    big = drawScaled(source, sw, sh, 1024)
    // Drop the full-size decode before making anything else.
    if (isBitmap) (source as ImageBitmap).close()
    else (source as HTMLImageElement).src = ''
    const preview = big.toDataURL('image/jpeg', 0.8)
    small = drawScaled(big, big.width, big.height, 640)
    const thumb = small.toDataURL('image/jpeg', 0.7)
    return { preview, thumb }
  } finally {
    if (isBitmap) {
      try {
        ;(source as ImageBitmap).close()
      } catch {
        /* already closed */
      }
    }
    freeCanvas(big)
    freeCanvas(small)
  }
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl)
  return res.blob()
}

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Keep Tab / Shift+Tab cycling inside the dialog. */
function trapTab(e: KeyboardEvent<HTMLDivElement>) {
  const nodes = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE))
  if (nodes.length === 0) return
  const first = nodes[0]
  const last = nodes[nodes.length - 1]
  const active = document.activeElement
  if (e.shiftKey && (active === first || active === e.currentTarget)) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && active === last) {
    e.preventDefault()
    first.focus()
  }
}

const KEYFRAMES = `
@keyframes ml-fade-in { from { opacity: 0 } to { opacity: 1 } }
@keyframes ml-slide-up { from { transform: translateY(32px); opacity: 0 } to { transform: translateY(0); opacity: 1 } }
@keyframes ml-scan { 0% { top: -18% } 100% { top: 108% } }
.ml-scan-bar { animation: ml-scan 1.4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .ml-scan-bar { animation: none; display: none; } }
`

export function AnalyzeSheet({ file, onLog, onDiscard }: AnalyzeSheetProps) {
  const [phase, setPhase] = useState<Phase>('analyzing')
  const [drafts, setDrafts] = useState<DraftItem[]>([])
  const [attempt, setAttempt] = useState(0)
  const [logging, setLogging] = useState(false)
  const [usedModelId, setUsedModelId] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  // Decode once per file (memoized so StrictMode's double effects and the
  // retry button reuse it). Null = decode failed: the analyzer still gets the
  // original file (the server converts HEIC) and the meal saves without a photo.
  const prepared = useMemo(() => preparePhoto(file).catch(() => null), [file])
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [noPreview, setNoPreview] = useState(false)
  useEffect(() => {
    let live = true
    prepared.then((p) => {
      if (!live) return
      if (p) setPreviewUrl(p.preview)
      else setNoPreview(true)
    })
    return () => {
      live = false
    }
  }, [prepared])

  // Lock body scroll while the sheet is open.
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  // Focus: remember the trigger, move focus into the dialog, and return it on close.
  useEffect(() => {
    const trigger =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialogRef.current?.focus()
    return () => {
      if (trigger?.isConnected) trigger.focus()
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setPhase('analyzing')
    markPhotoInFlight(true)
    prepared
      .then((p) => (p ? dataUrlToBlob(p.thumb).catch(() => file) : file))
      .then((blob) => getAnalyzer().analyze(blob))
      .then((result) => {
        if (cancelled) return
        setUsedModelId(result.modelId)
        setDrafts(result.items.map(toAnalyzedDraft))
        setPhase('ready')
      })
      .catch(() => {
        if (cancelled) return
        setPhase('error')
      })
      .finally(() => markPhotoInFlight(false))
    return () => {
      cancelled = true
      markPhotoInFlight(false)
    }
  }, [file, prepared, attempt])

  const updateDraft = (id: string, patch: Partial<DraftItem>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)))
  }

  const choosePortion = (id: string, step: number) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? applyPortion(d, step) : d)))
  }

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id))
  }

  const addBlankDraft = () => {
    setDrafts((prev) => [
      ...prev,
      {
        id: newId(),
        name: '',
        caloriesText: '',
        protein: 0,
        carbs: 0,
        fat: 0,
        baseCalories: 0,
        baseProtein: 0,
        baseCarbs: 0,
        baseFat: 0,
        portion: null,
        usual: null,
        confidence: 1,
        manual: true,
      },
    ])
  }

  const enterByHand = () => {
    addBlankDraft()
    setPhase('ready')
  }

  const closeSheet = () => {
    if (!logging) onDiscard()
  }

  const onDialogKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      closeSheet()
      return
    }
    if (e.key === 'Tab') trapTab(e)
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

  /** Log the meal. `provisional` = "save for later": logged now, flagged to check. */
  const handleSave = async (provisional: boolean) => {
    if (phase !== 'ready' || keptDrafts.length === 0 || logging) return
    setLogging(true)
    let photoDataUrl: string | undefined
    try {
      photoDataUrl = (await prepared)?.thumb
    } catch {
      // Photo failed to decode: log the meal without it.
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
      ...(d.portion !== null ? { portion: d.portion } : {}),
    }))
    // Remember each logged step so the next scan of the same food starts there.
    for (const d of keptDrafts) {
      if (d.portion !== null) rememberPortion(d.name.trim(), d.portion)
    }
    if (!provisional) hapticSuccess()
    onLog({
      id: newId(),
      timestamp: Date.now(),
      ...(photoDataUrl ? { photoDataUrl } : {}),
      ...(provisional ? { provisional: true } : {}),
      items,
    })
  }

  const sourceText = usedModelId ? sourceNote(usedModelId) : null

  return (
    <div className="fixed inset-0 z-50">
      <style>{KEYFRAMES}</style>
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
        style={{ animation: 'ml-fade-in 200ms ease-out both' }}
        onClick={closeSheet}
        aria-hidden
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Analyze meal photo"
        tabIndex={-1}
        onKeyDown={onDialogKeyDown}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] w-full max-w-[480px] flex-col rounded-t-3xl border-t border-line bg-card shadow-[var(--shadow-sheet)] focus:outline-none"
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
            ) : noPreview ? (
              <div className="flex h-full w-full items-center justify-center bg-black text-xs text-white/70">
                Preview unavailable
              </div>
            ) : (
              <div className="h-full w-full bg-black" aria-hidden />
            )}
            <button
              type="button"
              onClick={closeSheet}
              disabled={logging}
              aria-label="Close"
              className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-bg/70 text-ink backdrop-blur-sm transition-colors hover:bg-bg disabled:opacity-40"
            >
              <X size={18} aria-hidden />
            </button>
            {phase === 'analyzing' ? (
              <div className="absolute inset-0 bg-bg/35">
                <div
                  className="ml-scan-bar absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-accent/45 to-transparent"
                />
              </div>
            ) : null}
          </div>

          {phase === 'analyzing' ? (
            <div
              aria-live="polite"
              className="flex items-center justify-center gap-2 py-4 text-sm text-ink-dim"
            >
              <Loader2
                size={16}
                aria-hidden
                className="animate-spin text-accent-text motion-reduce:animate-none"
              />
              <span>Looking at your plate</span>
            </div>
          ) : null}

          {phase === 'error' ? (
            <div className="space-y-4 rounded-2xl border border-protein/30 bg-protein/10 p-5 text-center">
              <TriangleAlert size={22} className="mx-auto text-protein" aria-hidden />
              <p className="text-sm text-ink">
                We could not read this photo. You can try again or enter the meal by hand.
              </p>
              <div className="flex gap-3">
                <Button
                  className="min-h-11 flex-1"
                  onClick={() => setAttempt((n) => n + 1)}
                >
                  Try again
                </Button>
                <Button
                  variant="secondary"
                  className="min-h-11 flex-1"
                  onClick={enterByHand}
                >
                  Enter by hand
                </Button>
              </div>
            </div>
          ) : null}

          {phase === 'ready' ? (
            <div className="space-y-2.5">
              <p className="text-xs font-medium uppercase tracking-widest text-ink-dim">
                {usedModelId ? 'Detected items' : 'Your items'}
                {sourceText ? ` · ${sourceText}` : ''}
              </p>
              {drafts.length === 0 ? (
                <p className="py-2 text-sm text-ink-dim">
                  No items yet — add one below.
                </p>
              ) : null}
              <ul className="space-y-2.5">
                {drafts.map((d) => {
                  const label = confidenceLabel(d.confidence)
                  const ConfIcon = CONFIDENCE_ICON[label]
                  return (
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
                          className="min-h-11 min-w-0 flex-1 rounded-lg border border-transparent bg-bg/50 px-2.5 py-1.5 text-sm font-medium text-ink placeholder:text-ink-dim/50 transition-colors focus:border-accent/60 focus:outline-none"
                          aria-label="Item name"
                        />
                        <input
                          type="number"
                          min={0}
                          inputMode="numeric"
                          value={d.caloriesText}
                          placeholder="0"
                          onChange={(e) =>
                            // Typing over the kcal clears the portion step until one is pressed.
                            updateDraft(d.id, { caloriesText: e.target.value, portion: null })
                          }
                          className="tabular-nums min-h-11 w-16 shrink-0 rounded-lg border border-transparent bg-bg/50 px-2 py-1.5 text-right text-sm font-medium text-ink placeholder:text-ink-dim/50 transition-colors focus:border-accent/60 focus:outline-none"
                          aria-label="Calories"
                        />
                        <span className="shrink-0 text-[0.6875rem] text-ink-dim">kcal</span>
                        <button
                          type="button"
                          onClick={() => removeDraft(d.id)}
                          aria-label={`Remove ${d.name || 'item'}`}
                          className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-dim/60 transition-colors hover:bg-card hover:text-ink active:bg-card"
                        >
                          <X size={15} aria-hidden />
                        </button>
                      </div>

                      {!d.manual ? (
                        <div
                          role="group"
                          aria-label={`Portion for ${d.name.trim() || 'item'}`}
                          className="mt-2 flex gap-1 rounded-xl bg-bg/50 p-1"
                        >
                          {PORTION_STEPS.map((step) => {
                            const selected = d.portion === step
                            return (
                              <button
                                key={step}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => choosePortion(d.id, step)}
                                className={`tabular-nums min-h-11 min-w-11 flex-1 rounded-lg text-sm font-semibold transition-colors ${
                                  selected
                                    ? 'bg-accent text-accent-ink'
                                    : 'text-ink-dim hover:text-ink active:bg-card'
                                }`}
                              >
                                {PORTION_LABELS[step] ?? String(step)}
                              </button>
                            )
                          })}
                        </div>
                      ) : null}

                      {!d.manual && d.usual !== null && d.portion === d.usual ? (
                        <p className="mt-1.5 flex items-center gap-1 text-xs text-ink-dim">
                          <History size={13} aria-hidden />
                          Your usual
                        </p>
                      ) : null}

                      <div className="tabular-nums mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-1 text-xs">
                        <span className="text-protein">P {Math.round(d.protein)}g</span>
                        <span className="text-carbs">C {Math.round(d.carbs)}g</span>
                        <span className="text-fat">F {Math.round(d.fat)}g</span>
                        {!d.manual ? (
                          <span className="ml-auto inline-flex items-center gap-1 text-ink-dim">
                            <ConfIcon size={13} aria-hidden />
                            {label}
                          </span>
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ul>
              <button
                type="button"
                onClick={addBlankDraft}
                className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line py-2.5 text-sm font-medium text-ink-dim transition-colors hover:border-ink-dim/40 hover:text-ink active:bg-card-raised"
              >
                <Plus size={15} aria-hidden />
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
                <span
                  data-testid="sheet-total"
                  className="tabular-nums text-lg font-bold text-accent-text"
                >
                  {totals.calories.toLocaleString()} kcal
                </span>
              </div>
            </div>
          ) : null}
          <div className="flex gap-3">
            <Button
              variant="secondary"
              className="min-h-11 flex-1"
              onClick={closeSheet}
              disabled={logging}
            >
              Discard
            </Button>
            <Button
              className="min-h-11 flex-[1.6]"
              onClick={() => void handleSave(false)}
              disabled={phase !== 'ready' || keptDrafts.length === 0 || logging}
            >
              {logging ? (
                <>
                  <Loader2 size={16} aria-hidden className="animate-spin motion-reduce:animate-none" />
                  Logging…
                </>
              ) : (
                'Log meal'
              )}
            </Button>
          </div>
          {phase === 'ready' ? (
            <button
              type="button"
              onClick={() => void handleSave(true)}
              disabled={keptDrafts.length === 0 || logging}
              className="mt-1 flex min-h-11 w-full items-center justify-center rounded-xl text-sm font-medium text-ink-dim underline-offset-4 transition-colors hover:text-ink hover:underline disabled:pointer-events-none disabled:opacity-40"
            >
              Save for later
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
