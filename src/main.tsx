import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { installDynamicTypeGuard } from './lib/dynamicType'
import { installSimAutotest } from './lib/simAutotest'
import { applyStoredTheme } from './lib/theme'

applyStoredTheme()
installDynamicTypeGuard()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
installSimAutotest()

