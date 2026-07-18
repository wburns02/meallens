import { Card } from '../../components/ui/Card'
import { useStore } from '../../lib/store'

export function HistoryPage() {
  const { logs } = useStore()

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-bold text-ink">History</h1>
      </header>

      <Card>
        <p className="text-ink">History view is simmering…</p>
        <p className="mt-1 text-sm text-ink-dim">
          <span className="tabular-nums">{logs.length}</span>{' '}
          {logs.length === 1 ? 'day' : 'days'} logged so far. A scrollable
          day-by-day ledger lands here.
        </p>
      </Card>
    </div>
  )
}
