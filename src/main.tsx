import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/hub-ranks.css'
import './styles/arena.css'
import './styles/pages.css'
import './styles/flat.css'
import './styles/home-path.css'
import './styles/features.css'
import App from './App.tsx'
import { applyLook } from './lib/theme'
import { migrateLabels } from './lib/pipeline'
import { startAutoSync } from './lib/autosync'
import { capturePairLink, startCloudSync, syncCloud } from './lib/cloudsync'
import { startUpdateChecks } from './lib/update'

applyLook()
capturePairLink()
startUpdateChecks()
// Kopplungs-Link, während die App schon offen ist (z. B. aus der Android-App): merken und neu laden.
window.addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#/koppeln/')) return
  capturePairLink()
  location.reload()
})
// Erst den Stand anderer Geräte holen, dann neue chess.com-Partien, damit nichts doppelt analysiert wird.
void migrateLabels().then(async () => {
  startCloudSync()
  await syncCloud()
  startAutoSync()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    // Läuft schon ein alter Service Worker, lädt die Seite einmal neu, sobald der neue übernimmt.
    const hadController = !!navigator.serviceWorker.controller
    let reloaded = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return
      reloaded = true
      location.reload()
    })
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      void reg?.update()
      // Beim Zurückkehren in den Tab nach Updates schauen.
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void reg?.update() })
    })
  })
}
