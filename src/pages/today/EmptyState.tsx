import { ArrowUp, UtensilsCrossed } from 'lucide-react'
import { Card } from '../../components/ui/Card'

export function EmptyState() {
  return (
    <Card className="flex flex-col items-center gap-4 border-dashed px-6 py-10 text-center">
      <ArrowUp size={20} className="animate-bounce text-accent-text" aria-hidden />
      <div className="flex h-16 w-16 items-center justify-center rounded-full border border-line bg-card-raised">
        <UtensilsCrossed size={28} className="text-ink-dim" aria-hidden />
      </div>
      <div className="space-y-1.5">
        <p className="text-[0.9375rem] font-semibold text-ink">
          Nothing logged yet today
        </p>
        <p className="text-sm leading-relaxed text-ink-dim">
          Snap your first meal — it takes one photo.
        </p>
      </div>
    </Card>
  )
}
