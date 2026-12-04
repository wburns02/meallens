import { AboutCard } from './AboutCard'
import { AnalysisCard } from './AnalysisCard'
import { AppearanceCard } from './AppearanceCard'
import { DataCard } from './DataCard'
import { GoalsCard } from './GoalsCard'

export function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold text-ink">Settings</h1>
      </header>

      <GoalsCard />
      <AppearanceCard />
      <AnalysisCard />
      <DataCard />
      <AboutCard />
    </div>
  )
}
