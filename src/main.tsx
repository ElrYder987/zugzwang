import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/vivid.css'
import './styles/hub-ranks.css'
import './styles/arena.css'
import './styles/pages.css'
import { installSpotlight } from './lib/spotlight'
import App from './App.tsx'
import { applyLook } from './lib/theme'
import { migrateLabels } from './lib/pipeline'
import { startAutoSync } from './lib/autosync'

applyLook()
installSpotlight()
void migrateLabels().then(startAutoSync)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'))
}
