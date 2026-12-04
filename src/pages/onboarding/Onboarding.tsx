import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { markOnboarded } from '../../lib/onboarding'

/**
 * First-run welcome: three screens, in order. The free-logging promise comes
 * first, and the paywall stays out of the way until later.
 */
const PAGES = [
  {
    title: 'Snap your plate',
    body: 'One photo and MealLens estimates calories and macros.',
    image: '/brand/onb-snap.webp',
  },
  {
    title: 'You stay in charge',
    body: 'Check every item, change the portion, then log. Nothing is saved until you say so.',
    image: '/brand/onb-review.webp',
  },
  {
    title: 'Your meals stay here',
    body: 'Logging is free and unlimited. Your meals live on this phone. Premium only adds deeper insights.',
    image: '/brand/onb-private.webp',
  },
] as const

interface OnboardingProps {
  /** Called after the flag is written. The parent stops rendering this layer. */
  onDone: () => void
}

export function Onboarding({ onDone }: OnboardingProps) {
  const [index, setIndex] = useState(0)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const page = PAGES[index]
  const last = index === PAGES.length - 1

  // Move focus to the page heading so a screen reader announces each page.
  useEffect(() => {
    headingRef.current?.focus()
  }, [index])

  function finish() {
    markOnboarded()
    onDone()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to MealLens"
      // Fade in once on mount. Reduced motion gets an instant appearance.
      className="fixed inset-0 z-50 overflow-y-auto bg-bg text-ink transition-opacity duration-150 starting:opacity-0 motion-reduce:transition-none"
    >
      <div className="mx-auto flex min-h-full w-full max-w-[480px] flex-col px-6 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        <div className="flex min-h-11 justify-end">
          {last ? null : (
            <button
              type="button"
              onClick={finish}
              className="min-h-11 rounded-xl px-4 text-[0.9375rem] font-medium text-ink-dim transition-colors hover:text-ink"
            >
              Skip
            </button>
          )}
        </div>

        <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
          <img src={page.image} alt="" className="mx-auto h-56 w-auto max-w-full rounded-3xl object-contain" />
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="mt-8 text-[1.75rem] leading-tight font-bold text-ink outline-none"
          >
            {page.title}
          </h1>
          <p className="mt-3 max-w-[22rem] text-[1.0625rem] text-ink-dim">{page.body}</p>
        </div>

        <div
          role="group"
          aria-label={`Page ${index + 1} of ${PAGES.length}`}
          className="flex justify-center gap-2 pb-6"
        >
          {PAGES.map((_, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${i === index ? 'bg-accent' : 'bg-line'}`}
            />
          ))}
        </div>

        <Button full className="min-h-11" onClick={last ? finish : () => setIndex((i) => i + 1)}>
          {last ? 'Get started' : 'Next'}
        </Button>
      </div>
    </div>
  )
}
