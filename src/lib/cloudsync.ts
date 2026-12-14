// Abgleich zwischen Geräten (PC, Handy-App) über ein geheimes GitHub-Gist im Konto des Nutzers.
// Kostenlos, ohne eigenen Server: Jedes Gerät bekommt einen GitHub-Schlüssel (nur Recht "gist"),
// findet damit dasselbe Gist und gleicht seinen Stand damit ab. Der Stand ist in Dateien aufgeteilt
// (Einstellungen, Fehlerkarten, Partien in Fächern), damit nur Geändertes hochgeladen wird.
import { db, onLocalChange, withoutStamp, type Setting, type StoredGame, type TrainingCard } from './db'
import { LOCAL_SETTINGS, mergeTable, pickCard, pickGame, pickSetting } from './syncmerge'
import { reviveCard } from './srs'

const API = 'https://api.github.com'
const MARKER = 'zugzwang-sync.json'
const DESCRIPTION = 'Zugzwang: Trainingsstand für den Abgleich zwischen Geräten (nicht von Hand ändern)'
const GAME_BUCKETS = 32
const CARD_BUCKETS = 4
const STORE = 'zz-cloudsync-v1'
/** Nach einer Änderung so lange warten, bevor hochgeladen wird (sammelt viele kleine Änderungen). */
const PUSH_DELAY = 45_000
/** Bei geöffneter App so oft nach Änderungen anderer Geräte schauen. */
const PULL_INTERVAL = 4 * 60_000

export const TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=gist&description=Zugzwang%20Sync'

interface Meta { app: 'zugzwang'; format: 1; at: string; device?: string; hashes: Record<string, string> }

interface Stored {
  token?: string
  login?: string
  gistId?: string
  etag?: string
  /** Hashes des Cloud-Stands, den dieses Gerät zuletzt vollständig eingespielt hat */
  applied?: Record<string, string>
  lastSync?: number
  device?: string
}

export interface CloudState {
  connected: boolean
  login?: string
  phase: 'off' | 'idle' | 'syncing' | 'error'
  lastSync?: number
  message?: string
  /** Wie viele Datensätze beim letzten Abgleich von anderen Geräten kamen */
  received?: number
}

// ---------- Ablage auf diesem Gerät ----------

function load(): Stored {
  try { return JSON.parse(localStorage.getItem(STORE) ?? '{}') as Stored } catch { return {} }
}
function save(s: Stored) {
  localStorage.setItem(STORE, JSON.stringify(s))
}

let state: CloudState = initialState()
const listeners = new Set<(s: CloudState) => void>()

function initialState(): CloudState {
  if (typeof localStorage === 'undefined') return { connected: false, phase: 'off' }
  const s = load()
  return s.token ? { connected: true, login: s.login, phase: 'idle', lastSync: s.lastSync } : { connected: false, phase: 'off' }
}

function setState(patch: Partial<CloudState>) {
  state = { ...state, ...patch }
  for (const l of listeners) l(state)
}

export function subscribeCloud(fn: (s: CloudState) => void): () => void {
  listeners.add(fn)
  fn(state)
  return () => { listeners.delete(fn) }
}

export function cloudConnected(): boolean {
  return !!load().token
}

// ---------- Koppeln per QR-Code ----------
// Der PC zeigt einen QR-Code mit einem Link, der den Schlüssel im #-Teil trägt (wird nie an einen Server
// geschickt). Das Handy öffnet ihn, die Seite merkt sich den Schlüssel kurz und bietet das Verbinden an.

const PAIR_HASH = '#/koppeln/'
const PAIR_KEY = 'zz-pair-token'
export const SITE_URL = 'https://elryder987.github.io/zugzwang/'

export function pairLink(): string | null {
  const t = load().token
  return t ? `${SITE_URL}${PAIR_HASH}${t}` : null
}

/** Beim Start: Kopplungs-Link erkennen, Schlüssel zwischenspeichern und auf die Einstellungsseite gehen. */
export function capturePairLink(): void {
  if (typeof location === 'undefined' || !location.hash.startsWith(PAIR_HASH)) return
  const token = decodeURIComponent(location.hash.slice(PAIR_HASH.length)).trim()
  if (token) sessionStorage.setItem(PAIR_KEY, token)
  history.replaceState(null, '', `${location.pathname}${location.search}#/look`)
}

export function pendingPairToken(): string | null {
  if (typeof sessionStorage === 'undefined') return null
  return sessionStorage.getItem(PAIR_KEY)
}

export function clearPairToken(): void {
  sessionStorage.removeItem(PAIR_KEY)
}

// ---------- GitHub ----------

export class SyncError extends Error {
  readonly status: number
  constructor(message: string, status = 0) {
    super(message)
    this.status = status
  }
}

async function gh(token: string, path: string, init: RequestInit = {}): Promise<Response> {
  let res: Response
  try {
    res = await fetch(`${API}${path}`, {
      ...init,
      cache: 'no-store',
      headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}`, 'x-github-api-version': '2022-11-28', ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers },
    })
  } catch {
    throw new SyncError('Keine Verbindung zu GitHub. Bist du online?')
  }
  if (res.status === 401) throw new SyncError('GitHub lehnt den Schlüssel ab. Er ist falsch, abgelaufen oder wurde gelöscht.', 401)
  if (res.status === 403 || res.status === 429) {
    const body = await res.clone().json().catch(() => ({})) as { message?: string }
    if (/rate limit/i.test(body.message ?? '')) throw new SyncError('GitHub bremst gerade (zu viele Anfragen). Später klappt es wieder.', res.status)
    throw new SyncError('Dem Schlüssel fehlt das Recht "gist". Erstelle ihn mit dem Link neu und setze den Haken bei "gist".', res.status)
  }
  return res
}

interface GistFile { filename: string; content?: string; truncated?: boolean; raw_url?: string }
interface Gist { id: string; description: string | null; files: Record<string, GistFile | null>; updated_at: string }

async function findGist(token: string): Promise<string | undefined> {
  for (let page = 1; page <= 10; page++) {
    const res = await gh(token, `/gists?per_page=100&page=${page}`)
    if (!res.ok) throw new SyncError(`GitHub antwortet mit Fehler ${res.status}.`, res.status)
    const list = (await res.json()) as Gist[]
    const hit = list.find((g) => g.files && MARKER in g.files)
    if (hit) return hit.id
    if (list.length < 100) return undefined
  }
  return undefined
}

async function fileContent(f: GistFile): Promise<string> {
  if (!f.truncated && f.content !== undefined) return f.content
  if (!f.raw_url) throw new SyncError('Eine Datei im Gist ist unvollständig.')
  const res = await fetch(f.raw_url, { cache: 'no-store' })
  if (!res.ok) throw new SyncError(`Konnte ${f.filename} nicht laden (${res.status}).`)
  return res.text()
}

// ---------- Kodierung ----------

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream))
  return new Uint8Array(await out.arrayBuffer())
}

function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
function fromBase64(b64: string): Uint8Array {
  const s = atob(b64.trim())
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

export async function encode(records: unknown[]): Promise<string> {
  return toBase64(await pipe(new TextEncoder().encode(JSON.stringify(records)), new CompressionStream('gzip')))
}
export async function decode<T>(text: string): Promise<T[]> {
  return JSON.parse(new TextDecoder().decode(await pipe(fromBase64(text), new DecompressionStream('gzip')))) as T[]
}

async function hash(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('')
}

function bucketOf(id: string, n: number): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return (h >>> 0) % n
}

type Table = 'games' | 'cards' | 'settings'

function fileName(table: Table, bucket: number): string {
  if (table === 'settings') return 'settings.z'
  return `${table}-${String(bucket).padStart(2, '0')}.z`
}
function tableOf(file: string): Table | null {
  if (file === 'settings.z') return 'settings'
  if (/^games-\d+\.z$/.test(file)) return 'games'
  if (/^cards-\d+\.z$/.test(file)) return 'cards'
  return null
}

const keyOf = (r: { id?: string; key?: string }) => (r.id ?? r.key) as string
const byKey = (a: { id?: string; key?: string }, b: { id?: string; key?: string }) => (keyOf(a) < keyOf(b) ? -1 : 1)

/** Der lokale Stand, aufgeteilt in Dateien: Name -> Datensätze (sortiert, damit gleiche Daten gleich aussehen). */
export function splitSnapshot(games: StoredGame[], cards: TrainingCard[], settings: Setting[]): Map<string, unknown[]> {
  const files = new Map<string, unknown[]>()
  const add = (name: string, r: unknown) => { const l = files.get(name); if (l) l.push(r); else files.set(name, [r]) }
  for (const g of games) add(fileName('games', bucketOf(g.id, GAME_BUCKETS)), g)
  for (const c of cards) add(fileName('cards', bucketOf(c.id, CARD_BUCKETS)), c)
  for (const s of settings) if (!LOCAL_SETTINGS.has(s.key)) add(fileName('settings', 0), s)
  for (const l of files.values()) (l as { id?: string; key?: string }[]).sort(byKey)
  return files
}

// ---------- Abgleich ----------

/** Daten aus der Cloud mit den lokalen zusammenführen und einspielen. Gibt die Zahl geschriebener Datensätze zurück. */
export async function applyRemote(remote: { games: StoredGame[]; cards: TrainingCard[]; settings: Setting[] }): Promise<number> {
  const settings = remote.settings.filter((s) => !LOCAL_SETTINGS.has(s.key))
  const cards = remote.cards.map((c) => ({ ...c, card: reviveCard(c.card) }))
  return withoutStamp(() => db.transaction('rw', db.games, db.cards, db.settings, async () => {
    const [lg, lc, ls] = await Promise.all([
      db.games.bulkGet(remote.games.map((g) => g.id)),
      db.cards.bulkGet(cards.map((c) => c.id)),
      db.settings.bulkGet(settings.map((s) => s.key)),
    ])
    const g = mergeTable(lg.filter((x): x is StoredGame => !!x), remote.games, keyOf, pickGame).toLocal
    const c = mergeTable(lc.filter((x): x is TrainingCard => !!x), cards, keyOf, pickCard).toLocal
    const s = mergeTable(ls.filter((x): x is Setting => !!x), settings, keyOf, pickSetting).toLocal
    await Promise.all([db.games.bulkPut(g), db.cards.bulkPut(c), db.settings.bulkPut(s)])
    return g.length + c.length + s.length
  }))
}

let running: Promise<void> | null = null
let again = false
let pushTimer: ReturnType<typeof setTimeout> | undefined

/** Einmal vollständig abgleichen: Cloud holen, zusammenführen, Geändertes hochladen. */
export function syncCloud(): Promise<void> {
  if (!load().token) return Promise.resolve()
  if (running) { again = true; return running }
  running = (async () => {
    try {
      do {
        again = false
        await syncOnce()
      } while (again)
    } finally {
      running = null
    }
  })()
  return running
}

async function syncOnce(): Promise<void> {
  const st = load()
  const token = st.token
  if (!token) return
  setState({ phase: 'syncing', message: undefined })
  try {
    let received = 0
    let gistId = st.gistId ?? (await findGist(token))
    let remoteHashes: Record<string, string> = {}
    let etag = st.etag
    if (gistId) {
      const res = await gh(token, `/gists/${gistId}`, { headers: etag && st.applied ? { 'if-none-match': etag } : {} })
      if (res.status === 404) {
        gistId = undefined
        etag = undefined
        save({ ...load(), gistId: undefined, etag: undefined, applied: undefined })
      } else if (res.status === 304) {
        remoteHashes = st.applied ?? {}
      } else if (!res.ok) {
        throw new SyncError(`GitHub antwortet mit Fehler ${res.status}.`, res.status)
      } else {
        etag = res.headers.get('etag') ?? undefined
        const gist = (await res.json()) as Gist
        const metaFile = gist.files[MARKER]
        const meta = metaFile ? (JSON.parse(await fileContent(metaFile)) as Meta) : null
        remoteHashes = meta?.hashes ?? {}
        const applied = st.applied ?? {}
        const incoming = { games: [] as StoredGame[], cards: [] as TrainingCard[], settings: [] as Setting[] }
        for (const [name, h] of Object.entries(remoteHashes)) {
          if (applied[name] === h) continue
          const table = tableOf(name)
          const f = gist.files[name]
          if (!table || !f) continue
          const rows = await decode<never>(await fileContent(f))
          ;(incoming[table] as unknown[]).push(...rows)
        }
        received = await applyRemote(incoming)
        save({ ...load(), gistId, etag, applied: remoteHashes })
      }
    }

    // Hochladen, was sich vom Cloud-Stand unterscheidet.
    const [games, cards, settings] = await Promise.all([db.games.toArray(), db.cards.toArray(), db.settings.toArray()])
    const files = splitSnapshot(games, cards, settings)
    const hashes: Record<string, string> = {}
    const changed: Record<string, { content: string } | null> = {}
    for (const [name, rows] of files) {
      const h = await hash(JSON.stringify(rows))
      hashes[name] = h
      if (remoteHashes[name] !== h) changed[name] = { content: await encode(rows) }
    }
    for (const name of Object.keys(remoteHashes)) if (!files.has(name) && gistId) changed[name] = null
    if (Object.keys(changed).length || !gistId) {
      const meta: Meta = { app: 'zugzwang', format: 1, at: new Date().toISOString(), device: st.device, hashes }
      const body = JSON.stringify({ description: DESCRIPTION, files: { ...changed, [MARKER]: { content: JSON.stringify(meta, null, 1) } } })
      const res = gistId
        ? await gh(token, `/gists/${gistId}`, { method: 'PATCH', body })
        : await gh(token, '/gists', { method: 'POST', body: JSON.stringify({ ...JSON.parse(body), public: false }) })
      if (!res.ok) throw new SyncError(`Hochladen fehlgeschlagen (Fehler ${res.status}).`, res.status)
      const gist = (await res.json()) as Gist
      // Das ETag nach dem Hochladen gilt für die Antwort ohne Inhalt; beim nächsten Holen frisch laden.
      save({ ...load(), gistId: gist.id, etag: undefined, applied: hashes })
    }
    const now = Date.now()
    save({ ...load(), lastSync: now })
    setState({ phase: 'idle', lastSync: now, received, message: undefined })
    if (received && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('zugzwang-cloud', { detail: { received } }))
  } catch (e) {
    const err = e instanceof SyncError ? e : new SyncError(e instanceof Error ? e.message : String(e))
    setState({ phase: 'error', message: err.message })
    if (err.status === 401) save({ ...load(), etag: undefined })
  }
}

/** Schlüssel prüfen und speichern. Wirft einen verständlichen Fehler. */
export async function connectCloud(rawToken: string, device: string): Promise<string> {
  // Auch ein ganzer Kopplungs-Link (vom QR-Code) wird angenommen.
  const token = (rawToken.match(/(ghp_[A-Za-z0-9_]+|github_pat_[A-Za-z0-9_]+|gho_[A-Za-z0-9_]+)/)?.[1] ?? rawToken).trim()
  if (!/^(ghp_|github_pat_|gho_)[A-Za-z0-9_]{20,}$/.test(token)) throw new SyncError('Das sieht nicht wie ein GitHub-Schlüssel aus. Er beginnt mit "ghp_" oder "github_pat_".')
  const res = await gh(token, '/user')
  if (!res.ok) throw new SyncError(`GitHub antwortet mit Fehler ${res.status}.`, res.status)
  const login = ((await res.json()) as { login: string }).login
  const scopes = res.headers.get('x-oauth-scopes')
  if (scopes !== null && token.startsWith('ghp_') && !scopes.split(',').map((s) => s.trim()).includes('gist')) {
    throw new SyncError('Dem Schlüssel fehlt das Recht "gist". Erstelle ihn mit dem Link neu und setze den Haken bei "gist".')
  }
  save({ token, login, device })
  setState({ connected: true, login, phase: 'idle', lastSync: undefined, message: undefined })
  await syncCloud()
  return login
}

/** Beim nächsten Abgleich alle Cloud-Dateien neu zusammenführen (z. B. nach dem Einspielen einer Sicherung). */
export function forgetApplied() {
  if (typeof localStorage === 'undefined') return
  const s = load()
  if (s.token) save({ ...s, applied: undefined, etag: undefined })
}

export function disconnectCloud() {
  localStorage.removeItem(STORE)
  setState({ connected: false, login: undefined, phase: 'off', lastSync: undefined, message: undefined, received: undefined })
}

/** Nach lokalen Änderungen verzögert hochladen; bei geöffneter App regelmäßig holen. */
export function startCloudSync(): void {
  if (typeof window === 'undefined') return
  const schedule = (delay: number) => {
    if (!load().token) return
    clearTimeout(pushTimer)
    pushTimer = setTimeout(() => void syncCloud(), delay)
  }
  onLocalChange(() => schedule(PUSH_DELAY))
  document.addEventListener('visibilitychange', () => {
    if (!load().token) return
    // Beim Verlassen sofort hochladen, beim Zurückkommen holen.
    if (document.visibilityState === 'hidden' && pushTimer) { clearTimeout(pushTimer); pushTimer = undefined; void syncCloud() }
    if (document.visibilityState === 'visible' && Date.now() - (load().lastSync ?? 0) > 30_000) void syncCloud()
  })
  window.setInterval(() => { if (document.visibilityState === 'visible') void syncCloud() }, PULL_INTERVAL)
  // Android-App: Die Hülle meldet Pausieren und Fortsetzen ausdrücklich.
  window.addEventListener('zugzwang-pause', () => { if (load().token) { clearTimeout(pushTimer); pushTimer = undefined; void syncCloud() } })
  window.addEventListener('zugzwang-resume', () => { if (load().token && Date.now() - (load().lastSync ?? 0) > 30_000) void syncCloud() })
}
