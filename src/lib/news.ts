// Neuigkeiten aus der Schachwelt: Turnier-Übertragungen und Blog von Lichess.
// Läuft im Browser direkt gegen die öffentliche Lichess-API (CORS erlaubt), mit Zwischenspeicher.
// Alles ist defensiv gelesen: fehlt ein Feld oder ist Lichess nicht erreichbar, zeigt die App einfach weniger.

export interface NewsItem {
  id: string
  kind: 'live' | 'broadcast' | 'blog'
  title: string
  subtitle?: string
  url: string
  image?: string
  /** Zeitstempel in ms */
  date?: number
  /** Runden-ID für "Zug raten" (nur Übertragungen) */
  roundId?: string
}

const LICHESS = 'https://lichess.org'
const CACHE_KEY = 'zz-news-v1'
const CACHE_MS = 30 * 60 * 1000

type Json = Record<string, unknown>
const obj = (v: unknown): Json | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : null)
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined)
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const abs = (u: string | undefined): string | undefined => (!u ? undefined : u.startsWith('http') ? u : `${LICHESS}${u.startsWith('/') ? '' : '/'}${u}`)

/** Ein Eintrag aus /api/broadcast/top in ein NewsItem. */
export function parseBroadcast(entry: unknown, live: boolean): NewsItem | null {
  const e = obj(entry)
  const tour = obj(e?.tour)
  if (!tour) return null
  const name = str(tour.name)
  const url = abs(str(tour.url)) ?? (str(tour.slug) && str(tour.id) ? `${LICHESS}/broadcast/${tour.slug}/${tour.id}` : undefined)
  if (!name || !url) return null
  const round = obj(e?.round) ?? obj(e?.roundToLink)
  const dates = Array.isArray(tour.dates) ? tour.dates.map(num).filter((d): d is number => d !== undefined) : []
  const date = (live ? num(round?.startsAt) : undefined) ?? dates[dates.length - 1] ?? dates[0] ?? num(round?.startsAt) ?? num(tour.createdAt)
  const info = obj(tour.info)
  const subtitle = [str(round?.name), str(info?.format), str(info?.location)].filter(Boolean).join(' · ') || undefined
  return {
    id: `b-${str(tour.id) ?? name}`,
    kind: live ? 'live' : 'broadcast',
    title: name,
    subtitle,
    url: abs(str(round?.url)) ?? url,
    image: abs(str(tour.image)),
    date,
    roundId: str(round?.id),
  }
}

/** Antwort von /api/broadcast/top: laufende zuerst, dann vergangene. */
export function parseBroadcastTop(data: unknown, max = 8): NewsItem[] {
  const d = obj(data)
  if (!d) return []
  const active = Array.isArray(d.active) ? d.active : []
  const pastObj = obj(d.past)
  const past = Array.isArray(pastObj?.currentPageResults) ? (pastObj.currentPageResults as unknown[]) : []
  const out: NewsItem[] = []
  const seen = new Set<string>()
  for (const [list, live] of [[active, true], [past, false]] as const) {
    for (const e of list) {
      const item = parseBroadcast(e, live)
      if (item && !seen.has(item.id)) {
        seen.add(item.id)
        out.push(item)
      }
    }
  }
  return out.slice(0, max)
}

/** Atom-Feed des Lichess-Blogs (ohne DOMParser, damit es auch in Tests läuft). */
export function parseAtom(xml: string, max = 4): NewsItem[] {
  const out: NewsItem[] = []
  const entries = xml.split(/<entry[\s>]/).slice(1)
  for (const raw of entries) {
    const pick = (re: RegExp) => raw.match(re)?.[1]?.trim()
    const title = pick(/<title[^>]*>([\s\S]*?)<\/title>/)?.replace(/<!\[CDATA\[|\]\]>/g, '')
    const url = pick(/<link[^>]*href="([^"]+)"/)
    if (!title || !url) continue
    const date = Date.parse(pick(/<published>([^<]+)<\/published>/) ?? pick(/<updated>([^<]+)<\/updated>/) ?? '')
    const image = pick(/<media:thumbnail[^>]*url="([^"]+)"/) ?? pick(/<img[^>]*src=(?:"|&quot;)([^"&]+)/)
    out.push({ id: `blog-${url}`, kind: 'blog', title: decode(title), url: abs(url)!, image: abs(image), date: Number.isFinite(date) ? date : undefined })
    if (out.length >= max) break
  }
  return out
}

function decode(s: string): string {
  return s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
}

async function fetchWithTimeout(url: string, ms = 8000): Promise<Response> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  try {
    return await fetch(url, { signal: ctrl.signal })
  } finally {
    clearTimeout(t)
  }
}

export interface NewsResult {
  items: NewsItem[]
  error?: boolean
}

/** Holt Turniere und Blog. Nutzt den Zwischenspeicher, solange er jünger als 30 Minuten ist. */
export async function loadNews(force = false): Promise<NewsResult> {
  if (!force) {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as { at: number; items: NewsItem[] } | null
      if (cached && Date.now() - cached.at < CACHE_MS && cached.items.length) return { items: cached.items }
    } catch {
      /* kaputter Cache: neu laden */
    }
  }
  const [b, blog] = await Promise.allSettled([
    fetchWithTimeout(`${LICHESS}/api/broadcast/top?page=1`).then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
    fetchWithTimeout(`${LICHESS}/blog.atom`).then((r) => (r.ok ? r.text() : Promise.reject(r.status))),
  ])
  const broadcasts = b.status === 'fulfilled' ? parseBroadcastTop(b.value) : []
  const posts = blog.status === 'fulfilled' ? parseAtom(blog.value) : []
  const items = mergeNews(broadcasts, posts)
  if (items.length) localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), items }))
  else {
    // Offline: lieber alte Nachrichten als gar keine.
    try {
      const old = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as { items: NewsItem[] } | null
      if (old?.items.length) return { items: old.items, error: true }
    } catch {
      /* egal */
    }
  }
  return { items, error: !items.length }
}

/** Laufende Turniere zuerst, danach alles nach Datum, neueste oben. */
export function mergeNews(broadcasts: NewsItem[], posts: NewsItem[], max = 10): NewsItem[] {
  const live = broadcasts.filter((i) => i.kind === 'live')
  const rest = [...broadcasts.filter((i) => i.kind !== 'live'), ...posts].sort((a, b) => (b.date ?? 0) - (a.date ?? 0))
  return [...live, ...rest].slice(0, max)
}

/** PGN einer Übertragungsrunde (alle Partien). */
export async function loadRoundPgn(roundId: string): Promise<string> {
  const r = await fetchWithTimeout(`${LICHESS}/api/broadcast/round/${encodeURIComponent(roundId)}.pgn`, 15000)
  if (!r.ok) throw new Error(`Lichess ${r.status}`)
  return r.text()
}

export function newsDate(ms?: number): string {
  if (!ms) return ''
  return new Date(ms).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })
}
