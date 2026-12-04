import { useState } from 'react'
import {
  BrowserRouter,
  NavLink,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import { CalendarDays, ChartLine, Settings2, Utensils } from 'lucide-react'
import { StoreProvider } from './lib/store'
import { hapticTap } from './lib/haptics'
import { hasOnboarded } from './lib/onboarding'
import { Onboarding } from './pages/onboarding/Onboarding'
import { TodayPage } from './pages/today/TodayPage'
import { HistoryPage } from './pages/history/HistoryPage'
import { InsightsPage } from './pages/insights/InsightsPage'
import { PaywallPage } from './pages/paywall/PaywallPage'
import { SettingsPage } from './pages/settings/SettingsPage'

// Today is the day's log; the camera lives on that page as the Snap button.
const TABS = [
  { to: '/', label: 'Today', icon: Utensils },
  { to: '/history', label: 'History', icon: CalendarDays },
  { to: '/insights', label: 'Insights', icon: ChartLine },
  { to: '/settings', label: 'Settings', icon: Settings2 },
] as const

function TabBar() {
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-20">
      <div className="mx-auto max-w-[480px] border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="grid grid-cols-4">
          {TABS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => hapticTap()}
              className={({ isActive }) =>
                `flex min-h-[2.75rem] w-full min-w-0 flex-col items-center gap-1 pt-2.5 pb-2 text-[0.6875rem] font-medium transition-colors ${
                  isActive ? 'text-accent-text' : 'text-ink-dim hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={24} strokeWidth={isActive ? 2.25 : 1.75} />
                  <span
                    className={`min-w-0 break-words text-center ${
                      isActive ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    {label}
                  </span>
                  <span
                    className={`h-1 w-1 rounded-full ${
                      isActive ? 'bg-accent' : 'bg-transparent'
                    }`}
                  />
                </>
              )}
            </NavLink>
          ))}
        </div>
      </div>
    </nav>
  )
}

function AppShell() {
  // Paywall is a focused full-screen: no tab bar, no ghost gap below.
  const isPaywall = useLocation().pathname === '/paywall'
  return (
    <div className="min-h-dvh bg-bg text-ink">
      <div className="mx-auto min-h-dvh max-w-[480px]">
        <main
          className={`px-4 pt-[calc(env(safe-area-inset-top)+1rem)] ${
            isPaywall ? 'pb-0' : 'pb-32'
          }`}
        >
          <Routes>
            <Route path="/" element={<TodayPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/insights" element={<InsightsPage />} />
            <Route path="/paywall" element={<PaywallPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </main>
        {isPaywall ? null : <TabBar />}
      </div>
    </div>
  )
}

function App() {
  // Dismissal lives in App state, so it re-renders into the app without a
  // reload, even when storage is blocked and the flag cannot be persisted.
  const [onboarded, setOnboarded] = useState(hasOnboarded)
  return (
    <BrowserRouter>
      <StoreProvider>
        {onboarded ? (
          <AppShell />
        ) : (
          <Onboarding onDone={() => setOnboarded(true)} />
        )}
      </StoreProvider>
    </BrowserRouter>
  )
}

export default App
