import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { CrashProbe } from './components/CrashProbe'
import { ErrorBoundary } from './components/ErrorBoundary'
import { installCrashLog } from './lib/crashLog'
import { installDynamicTypeGuard } from './lib/dynamicType'
import { installSimAutotest } from './lib/simAutotest'
import { applyStoredTheme } from './lib/theme'

installCrashLog()
applyStoredTheme()
installDynamicTypeGuard()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <CrashProbe />
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
installSimAutotest()

