import { Card } from '../../components/ui/Card'

export function PaywallPage() {
  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-bold text-ink">MealLens Pro</h1>
      </header>

      <Card>
        <p className="text-ink">The Pro pitch is being plated…</p>
        <p className="mt-1 text-sm text-ink-dim">
          Unlimited scans, on-device analysis, and deeper insights will be
          offered here.
        </p>
      </Card>
    </div>
  )
}
