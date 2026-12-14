import 'fake-indexeddb/auto'
import { beforeAll, describe, expect, it, vi } from 'vitest'

// Minimaler localStorage für Node.
const mem = new Map<string, string>()
;(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
}

// Ein nachgebautes GitHub mit Gists im Speicher.
type File = { filename: string; content: string }
const gists = new Map<string, { id: string; description: string; files: Record<string, File>; rev: number }>()
const calls: string[] = []
const TOKEN = 'ghp_' + 'x'.repeat(36)

function reply(status: number, body?: unknown, headers: Record<string, string> = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })
}

vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
  const u = new URL(url)
  const method = init.method ?? 'GET'
  const headers = new Headers(init.headers)
  calls.push(`${method} ${u.pathname}`)
  if (headers.get('authorization') !== `Bearer ${TOKEN}`) return reply(401, { message: 'Bad credentials' })
  if (u.pathname === '/user') return reply(200, { login: 'ElrYder987' }, { 'x-oauth-scopes': 'gist' })
  if (u.pathname === '/gists' && method === 'GET') return reply(200, [...gists.values()])
  if (u.pathname === '/gists' && method === 'POST') {
    const b = JSON.parse(String(init.body))
    const id = `g${gists.size + 1}`
    const files: Record<string, File> = {}
    for (const [n, f] of Object.entries(b.files as Record<string, { content: string }>)) files[n] = { filename: n, content: f.content }
    gists.set(id, { id, description: b.description, files, rev: 1 })
    return reply(201, gists.get(id))
  }
  const m = u.pathname.match(/^\/gists\/(\w+)$/)
  const g = m && gists.get(m[1])
  if (!g) return reply(404, { message: 'Not Found' })
  if (method === 'GET') {
    const etag = `"r${g.rev}"`
    if (headers.get('if-none-match') === etag) return reply(304)
    return reply(200, g, { etag })
  }
  if (method === 'PATCH') {
    const b = JSON.parse(String(init.body))
    for (const [n, f] of Object.entries(b.files as Record<string, { content: string } | null>)) {
      if (f === null) delete g.files[n]
      else g.files[n] = { filename: n, content: f.content }
    }
    g.rev++
    return reply(200, g)
  }
  return reply(405)
})

const { db, setSetting, getSetting, withoutStamp } = await import('../db')
const cs = await import('../cloudsync')
const { newCard } = await import('../srs')

const mkCard = (id: string, reviews: number) => ({ id, gameId: 'g1', ply: 1, kind: 'hung_piece', severity: 'blunder', card: newCard(new Date('2026-12-01')), reviews, lapses: 0 }) as never
const mkGame = (id: string, analyzed = false) => ({ id, url: '', pgn: '1. e4', endTime: 1, timeClass: 'rapid', timeControl: '600', color: 'white', opponent: 'x', opponentRating: 500, rating: 580, result: 'win', rated: true, ...(analyzed ? { analysis: { gameId: id } as never, analyzedAt: 5 } : {}) }) as never

async function wipeDevice() {
  await withoutStamp(async () => { await Promise.all([db.games.clear(), db.cards.clear(), db.settings.clear()]) })
  mem.clear()
}

describe('Geräte-Sync über ein Gist', () => {
  beforeAll(async () => { await db.open() })

  it('stempelt lokale Änderungen mit mt', async () => {
    await setSetting('eloGoal', '650')
    const a = (await db.settings.get('eloGoal'))!.mt!
    expect(a).toBeGreaterThan(0)
    await new Promise((r) => setTimeout(r, 5))
    await setSetting('eloGoal', '700')
    expect((await db.settings.get('eloGoal'))!.mt!).toBeGreaterThan(a)
    await db.cards.put(mkCard('c0', 0))
    await db.cards.update('c0', { reviews: 1 })
    expect((await db.cards.get('c0'))!.mt).toBeGreaterThan(0)
  })

  it('PC lädt hoch, Handy holt alles und beide haben am Ende denselben Stand', async () => {
    await wipeDevice()
    // PC: zwei Partien (eine analysiert), Karten, Fortschritt
    await db.games.bulkPut([mkGame('g1', true), mkGame('g2')])
    await db.cards.bulkPut([mkCard('c1', 3), mkCard('c2', 0)])
    await setSetting('progress', JSON.stringify({ xp: 100, lessonsDone: ['pc'], days: { '2026-12-13': 100 }, plan: {} }))
    await setSetting('username', 'ElrYder')
    await setSetting('lastSync', '123')
    expect(await cs.connectCloud(TOKEN, 'PC')).toBe('ElrYder987')
    expect(gists.size).toBe(1)
    const gist = [...gists.values()][0]
    expect(Object.keys(gist.files)).toContain('zugzwang-sync.json')
    expect(Object.keys(gist.files)).toContain('settings.z')
    const pcStore = new Map(mem)

    // Handy: frisch, eigene Lektion, Karte c2 dort schon zweimal geübt
    await wipeDevice()
    await db.cards.put(mkCard('c2', 2))
    await setSetting('progress', JSON.stringify({ xp: 40, lessonsDone: ['handy'], days: { '2026-12-14': 40 }, plan: {} }))
    await cs.connectCloud(TOKEN, 'Handy')
    expect(await db.games.count()).toBe(2)
    expect((await db.games.get('g1'))!.analysis).toBeTruthy()
    expect((await db.cards.get('c1'))!.reviews).toBe(3)
    expect((await db.cards.get('c2'))!.reviews).toBe(2)
    expect((await db.cards.get('c1'))!.card.due).toBeInstanceOf(Date)
    expect(await getSetting('username')).toBe('ElrYder')
    expect(await getSetting('lastSync')).toBeUndefined() // nur pro Gerät
    const p = JSON.parse((await getSetting('progress'))!)
    expect(p.lessonsDone.sort()).toEqual(['handy', 'pc'])
    expect(p.xp).toBe(140)

    // Zurück zum PC: holt den Stand des Handys (nur geänderte Dateien)
    const handyStore = new Map(mem)
    await wipeDevice()
    await db.games.bulkPut([mkGame('g1', true), mkGame('g2')])
    await db.cards.bulkPut([mkCard('c1', 3), mkCard('c2', 0)])
    await setSetting('progress', JSON.stringify({ xp: 100, lessonsDone: ['pc'], days: { '2026-12-13': 100 }, plan: {} }))
    for (const [k, v] of pcStore) mem.set(k, v)
    await cs.syncCloud()
    expect((await db.cards.get('c2'))!.reviews).toBe(2)
    expect(JSON.parse((await getSetting('progress'))!).xp).toBe(140)
    void handyStore
  })

  it('lädt nichts hoch, wenn sich nichts geändert hat', async () => {
    await cs.syncCloud()
    calls.length = 0
    await cs.syncCloud()
    expect(calls.filter((c) => c.startsWith('PATCH'))).toEqual([])
  })

  it('meldet einen ungültigen Schlüssel verständlich', async () => {
    await expect(cs.connectCloud('hallo', 'PC')).rejects.toThrow(/ghp_/)
    await expect(cs.connectCloud('ghp_' + 'y'.repeat(36), 'PC')).rejects.toThrow(/lehnt den Schlüssel ab/)
  })

  it('Kodierung hin und zurück', async () => {
    const rows = [{ id: 'ä', n: 1 }, { id: 'b', s: 'x'.repeat(10000) }]
    expect(await cs.decode(await cs.encode(rows))).toEqual(rows)
  })
})
