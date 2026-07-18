import { Card } from '../../components/ui/Card'

export function InsightsPage() {
  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-bold text-ink">Insights</h1>
      </header>

      <Card>
        <p className="text-ink">Insights are still marinating…</p>
        <p className="mt-1 text-sm text-ink-dim">
          Weekly calorie trends, macro splits, and streak stats will render
          here.
        </p>
      </Card>
    </div>
  )
}
