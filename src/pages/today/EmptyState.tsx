import { Card } from '../../components/ui/Card'

export function EmptyState() {
  return (
    <Card className="flex flex-col items-center gap-4 border-dashed px-6 py-10 text-center">
      <img
        src="/brand/empty-plate.webp"
        alt=""
        className="h-32 w-32 object-contain"
      />
      <div className="space-y-1.5">
        <p className="text-[0.9375rem] font-semibold text-ink">
          Nothing logged yet today
        </p>
        <p className="text-sm leading-relaxed text-ink-dim">
          Snap your first meal. One photo is enough.
        </p>
      </div>
    </Card>
  )
}
