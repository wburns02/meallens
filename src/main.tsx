import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { installAndroidBack } from './lib/androidBack'
import { installSimAutotest } from './lib/simAutotest'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
installAndroidBack()
installSimAutotest()

