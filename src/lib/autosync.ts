// Automatischer Abgleich mit chess.com: Beim Öffnen und alle 30 Minuten neue Partien holen
// und im Hintergrund analysieren. Der Fortschritt wird als Ereignis an die Oberfläche gemeldet.
import { db, getSetting, setSetting } from './db'
import { analyzePending, importGames, type AnalyzeProgress } from './pipeline'

export interface SyncState {
  phase: 'idle' | 'import' | 'analyze' | 'error'
  fresh?: number
  progress?: AnalyzeProgress
  message?: string
}

let state: SyncState = { phase: 'idle' }
let running = false
const listeners = new Set<(s: SyncState) => void>()

function set(s: SyncState) {
  state = s
  for (const l of listeners) l(s)
}

export function subscribeSync(fn: (s: SyncState) => void): () => void {
  listeners.add(fn)
  fn(state)
  return () => { listeners.delete(fn) }
}

const INTERVAL = 30 * 60 * 1000

/** Holt neue Partien (wenn ein Benutzername gespeichert ist) und analysiert alles Offene. */
export async function syncNow(opts: { username?: string; months?: number; force?: boolean } = {}): Promise<void> {
  if (running) return
  const username = opts.username ?? (await getSetting('username'))
  if (!username) return
  const last = Number((await getSetting('lastSync')) ?? 0)
  if (!opts.force && Date.now() - last < INTERVAL) {
    // Kein neuer Import nötig, aber liegengebliebene Analysen fortsetzen.
    if (await db.games.filter((g) => !g.analysis).count()) await analyze()
    return
  }
  running = true
  try {
    set({ phase: 'import' })
    const months = opts.months ?? 2
    const fresh = await importGames(username, months)
    await setSetting('lastSync', String(Date.now()))
    set({ phase: 'analyze', fresh })
    await analyze(fresh)
  } catch (e) {
    set({ phase: 'error', message: e instanceof Error ? e.message : String(e) })
  } finally {
    running = false
  }
}

async function analyze(fresh?: number) {
  // Fortschritt höchstens viermal pro Sekunde melden, sonst rendert die Oberfläche bei jeder Stellung neu.
  let last = 0
  const n = await analyzePending((p) => {
    const now = Date.now()
    if (now - last < 250 && p.position < p.positions) return
    last = now
    set({ phase: 'analyze', fresh, progress: p })
  })
  set({ phase: 'idle', fresh, message: n ? `${n} Partien analysiert` : undefined })
}

export function startAutoSync(): void {
  window.setTimeout(() => void syncNow(), 2500)
  window.setInterval(() => void syncNow(), INTERVAL)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow()
  })
}
