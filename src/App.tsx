import { useEffect } from 'react'
import {
  BrowserRouter,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { CalendarDays, Camera, ChartLine, Settings2 } from 'lucide-react'
import { BACK_EVENT, peekBackHandler } from './lib/androidBack'
import { StoreProvider } from './lib/store'
import { TodayPage } from './pages/today/TodayPage'
import { HistoryPage } from './pages/history/HistoryPage'
import { InsightsPage } from './pages/insights/InsightsPage'
import { PaywallPage } from './pages/paywall/PaywallPage'
import { SettingsPage } from './pages/settings/SettingsPage'

const TABS = [
  { to: '/', label: 'Today', icon: Camera },
  { to: '/history', label: 'History', icon: CalendarDays },
  { to: '/insights', label: 'Insights', icon: ChartLine },
  { to: '/settings', label: 'Settings', icon: Settings2 },
] as const

function TabBar() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20">
      <div className="mx-auto max-w-[480px] border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="grid grid-cols-4">
          {TABS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-accent' : 'text-ink-dim hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={22} strokeWidth={isActive ? 2.25 : 1.75} />
                  <span>{label}</span>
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

/**
 * Answers the native back button (see BACK_EVENT) in router terms, innermost
 * first: close the top open surface, else walk back through in-app history,
 * else return to Today. If none applies the event stays unhandled and the
 * native shell exits the app.
 */
function useBackEvent(): void {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  useEffect(() => {
    const onBack = (ev: Event) => {
      const detail = (ev as CustomEvent<{ handled: boolean } | null>).detail
      const markHandled = () => {
        if (detail) detail.handled = true
      }

      const top = peekBackHandler()
      if (top) {
        top()
        markHandled()
        return
      }
      const idx = (window.history.state as { idx?: number } | null)?.idx
      if (typeof idx === 'number' && idx > 0) {
        navigate(-1)
        markHandled()
        return
      }
      if (pathname !== '/') {
        navigate('/', { replace: true })
        markHandled()
      }
    }
    window.addEventListener(BACK_EVENT, onBack)
    return () => window.removeEventListener(BACK_EVENT, onBack)
  }, [navigate, pathname])
}

function AppShell() {
  useBackEvent()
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
  return (
    <BrowserRouter>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </BrowserRouter>
  )
}

export default App
