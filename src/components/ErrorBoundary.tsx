import { Component, type ErrorInfo, type ReactNode } from 'react'
import { recordCrash } from '../lib/crashLog'

interface State {
  error: Error | null
}

/**
 * Last line of defence: a render or effect error anywhere below shows a
 * recovery screen instead of a blank app. Logged meals stay in storage.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    recordCrash('render', error)
    console.error('MEALLENS_CRASH', error, info.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div
        role="alert"
        className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-center justify-center gap-4 bg-bg px-6 text-center text-ink"
      >
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="text-sm text-ink-dim">
          Your logged meals are safe. Reopen MealLens to keep going.
        </p>
        <button
          type="button"
          onClick={() => {
            window.location.hash = ''
            window.location.reload()
          }}
          className="min-h-11 rounded-2xl bg-accent px-6 py-3 font-semibold text-white"
        >
          Reopen MealLens
        </button>
        <p className="max-w-full break-words font-mono text-[0.6875rem] text-ink-dim">
          {error.name}: {error.message}
        </p>
      </div>
    )
  }
}
