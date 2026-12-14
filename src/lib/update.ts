// Neue Version erkennen: Die Seite fragt version.json ab (am Service Worker und HTTP-Cache vorbei) und lädt neu,
// wenn online ein anderer Build liegt. Wichtig für die Android-App, die tagelang im Speicher bleiben kann.
// Mitten in einer Übung wird nicht neu geladen, sondern erst beim nächsten Seitenwechsel.
import { APP_BUILD } from './version'

/** Seiten, auf denen ein Neuladen nichts unterbricht. */
const SAFE = /^#\/(today|home|training|path|stats|mine|ranks|lessons|openings|look|puzzles|play|vision)?$/

let pending = false
let lastCheck = 0

let target = ''

export async function newerBuildOnline(): Promise<boolean> {
  if (!APP_BUILD) return false
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return false
    const { build } = (await res.json()) as { build?: string }
    if (!build || build === APP_BUILD) return false
    // Nicht in eine Schleife geraten, falls der Server kurz noch die alte Seite ausliefert.
    const tried = JSON.parse(sessionStorage.getItem('zz-update-tried') ?? 'null') as { build: string; at: number } | null
    if (tried && tried.build === build && Date.now() - tried.at < 10 * 60_000) return false
    target = build
    return true
  } catch {
    return false
  }
}

function reload() {
  sessionStorage.setItem('zz-update-tried', JSON.stringify({ build: target, at: Date.now() }))
  location.reload()
}

function reloadWhenSafe() {
  if (SAFE.test(location.hash)) reload()
  else pending = true
}

export async function checkForUpdate(force = false): Promise<void> {
  if (pending) return
  if (!force && Date.now() - lastCheck < 60_000) return
  lastCheck = Date.now()
  if (await newerBuildOnline()) reloadWhenSafe()
}

export function startUpdateChecks(): void {
  if (typeof window === 'undefined' || !import.meta.env.PROD) return
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void checkForUpdate() })
  window.addEventListener('zugzwang-resume', () => void checkForUpdate())
  window.addEventListener('hashchange', () => { if (pending && SAFE.test(location.hash)) reload() })
  window.setInterval(() => { if (document.visibilityState === 'visible') void checkForUpdate() }, 15 * 60_000)
  window.setTimeout(() => void checkForUpdate(true), 5000)
}
