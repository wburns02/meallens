import { Card } from '../../components/ui/Card'
import { useStore } from '../../lib/store'

export function SettingsPage() {
  const { goals } = useStore()

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-bold text-ink">Settings</h1>
      </header>

      <Card>
        <p className="text-ink">Settings are being seasoned…</p>
        <p className="mt-1 text-sm text-ink-dim">
          Goal editing, data export, and the model source picker land here.
          Current goal:{' '}
          <span className="tabular-nums">{goals.calories} kcal</span>.
        </p>
      </Card>
    </div>
  )
}
