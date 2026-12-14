// Zusammenführen zweier Datenstände (dieses Gerät und der Stand in der Cloud), ohne Fortschritt zu verlieren.
// Jeder Datensatz trägt `mt` (zuletzt geändert, ms). Wo ein Datensatz Fortschritt zählt (Fehlerkarten,
// XP, Lernpfad, Eröffnungskarten), wird nicht einfach der neuere genommen, sondern sinnvoll vereinigt:
// Wer auf dem Handy eine Lektion abschließt und am PC ein Puzzle löst, behält beides.
import type { Setting, StoredGame, TrainingCard } from './db'

type Timed = { mt?: number }

const mt = (r: Timed | undefined) => r?.mt ?? 0

/** Partie: die analysierte gewinnt, dann die später analysierte, dann die zuletzt geänderte. */
export function pickGame(a: StoredGame, b: StoredGame): StoredGame {
  if (!!a.analysis !== !!b.analysis) return a.analysis ? a : b
  if ((a.analyzedAt ?? 0) !== (b.analyzedAt ?? 0)) return (a.analyzedAt ?? 0) > (b.analyzedAt ?? 0) ? a : b
  return mt(b) > mt(a) ? b : a
}

/** Fehlerkarte: mehr Wiederholungen gewinnen (das ist der weitergeübte Stand), sonst die zuletzt geänderte. */
export function pickCard(a: TrainingCard, b: TrainingCard): TrainingCard {
  if (a.reviews !== b.reviews) return a.reviews > b.reviews ? a : b
  return mt(b) > mt(a) ? b : a
}

function parse<T>(v: string | undefined, fallback: T): T {
  if (!v) return fallback
  try { return JSON.parse(v) as T } catch { return fallback }
}

const union = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])]

type Merger = (a: string, b: string, newer: string) => string

interface ProgressLike { xp: number; lessonsDone: string[]; days: Record<string, number>; plan: Record<string, string[]> }
interface NodeResultLike { at: string; passed: boolean }
interface FsrsLike { reps?: number; last_review?: string | Date | null; due?: string | Date }
interface StatsLike { played?: number }
interface BotLike { games?: number }

const time = (d: string | Date | null | undefined) => (d ? +new Date(d) : 0)

/** Einstellungen mit eigener Zusammenführung. Alle anderen: die zuletzt geänderte gewinnt. */
const MERGERS: Record<string, Merger> = {
  progress(a, b) {
    const x = parse<ProgressLike>(a, { xp: 0, lessonsDone: [], days: {}, plan: {} })
    const y = parse<ProgressLike>(b, { xp: 0, lessonsDone: [], days: {}, plan: {} })
    const days: Record<string, number> = { ...x.days }
    for (const [d, n] of Object.entries(y.days ?? {})) days[d] = Math.max(days[d] ?? 0, n)
    const plan: Record<string, string[]> = { ...x.plan }
    for (const [d, list] of Object.entries(y.plan ?? {})) plan[d] = union(plan[d], list)
    // XP: Pro Tag zählt das Maximum beider Geräte; was ein Gerät darüber hinaus hat, bleibt erhalten.
    const sumX = Object.values(x.days ?? {}).reduce((s, n) => s + n, 0)
    const sumY = Object.values(y.days ?? {}).reduce((s, n) => s + n, 0)
    const sumM = Object.values(days).reduce((s, n) => s + n, 0)
    const xp = Math.max(x.xp ?? 0, y.xp ?? 0, sumM + Math.max((x.xp ?? 0) - sumX, (y.xp ?? 0) - sumY, 0))
    return JSON.stringify({ ...x, ...y, xp, lessonsDone: union(x.lessonsDone, y.lessonsDone), days, plan })
  },
  pathState(a, b) {
    const x = parse<Record<string, NodeResultLike>>(a, {})
    const y = parse<Record<string, NodeResultLike>>(b, {})
    const out = { ...x }
    for (const [id, r] of Object.entries(y)) {
      const p = out[id]
      if (!p || (r.passed && !p.passed) || (r.passed === p.passed && r.at > p.at)) out[id] = r
    }
    return JSON.stringify(out)
  },
  openingCards(a, b) {
    const x = parse<Record<string, FsrsLike>>(a, {})
    const y = parse<Record<string, FsrsLike>>(b, {})
    const out = { ...x }
    for (const [id, c] of Object.entries(y)) {
      const p = out[id]
      if (!p || time(c.last_review) > time(p.last_review) || (time(c.last_review) === time(p.last_review) && (c.reps ?? 0) > (p.reps ?? 0))) out[id] = c
    }
    return JSON.stringify(out)
  },
  openingSlips(a, b) {
    const x = parse<Record<string, { at: number }>>(a, {})
    const y = parse<Record<string, { at: number }>>(b, {})
    const out = { ...x }
    for (const [id, s] of Object.entries(y)) if (!out[id] || s.at > out[id].at) out[id] = s
    return JSON.stringify(out)
  },
  // Zähler-Objekte: der Stand mit mehr gespielten Aufgaben/Partien ist der weitergekommene.
  puzzleStats: (a, b, newer) => {
    const pa = parse<StatsLike>(a, {}).played ?? 0
    const pb = parse<StatsLike>(b, {}).played ?? 0
    return pa === pb ? newer : pa > pb ? a : b
  },
  botRecord: (a, b, newer) => {
    const ga = parse<BotLike>(a, {}).games ?? 0
    const gb = parse<BotLike>(b, {}).games ?? 0
    return ga === gb ? newer : ga > gb ? a : b
  },
  visionBest(a, b) {
    const x = parse<Record<string, number>>(a, {})
    const y = parse<Record<string, number>>(b, {})
    const out = { ...x }
    for (const [k, v] of Object.entries(y)) out[k] = Math.max(out[k] ?? 0, v)
    return JSON.stringify(out)
  },
  sprintBest: (a, b) => String(Math.max(Number(a) || 0, Number(b) || 0)),
  scenarioResults(a, b) {
    const x = parse<Record<string, { tries: number; solved: number }>>(a, {})
    const y = parse<Record<string, { tries: number; solved: number }>>(b, {})
    const out = { ...x }
    for (const [k, v] of Object.entries(y)) {
      const p = out[k]
      out[k] = !p ? v : { tries: Math.max(p.tries, v.tries), solved: Math.max(p.solved, v.solved) }
    }
    return JSON.stringify(out)
  },
}

/** Einstellungen, die nur auf diesem Gerät gelten und nicht abgeglichen werden. */
export const LOCAL_SETTINGS = new Set(['lastSync'])

export function pickSetting(a: Setting, b: Setting): Setting {
  if (a.value === b.value) return mt(b) > mt(a) ? b : a
  const newer = mt(b) > mt(a) ? b : a
  const merge = MERGERS[a.key]
  if (!merge) return newer
  const value = merge(a.value, b.value, newer.value)
  if (value === a.value) return a
  if (value === b.value) return b
  return { key: a.key, value, mt: Math.max(mt(a), mt(b)) }
}

export interface MergeResult<T> {
  /** Zusammengeführte Datensätze, die auf diesem Gerät neu geschrieben werden müssen */
  toLocal: T[]
  /** true, wenn der Cloud-Stand nicht mehr dem zusammengeführten entspricht */
  remoteStale: boolean
}

/**
 * Führt lokale und entfernte Datensätze zusammen. Gibt zurück, was lokal geschrieben werden muss
 * und ob die Cloud danach aktualisiert werden muss.
 */
export function mergeTable<T extends Timed>(local: T[], remote: T[], keyOf: (r: T) => string, pick: (a: T, b: T) => T): MergeResult<T> {
  const mine = new Map(local.map((r) => [keyOf(r), r]))
  const toLocal: T[] = []
  let remoteStale = false
  const seen = new Set<string>()
  for (const r of remote) {
    const k = keyOf(r)
    seen.add(k)
    const l = mine.get(k)
    if (!l) { toLocal.push(r); continue }
    const w = pick(l, r)
    if (w !== l && !same(w, l)) toLocal.push(w)
    if (w !== r && !same(w, r)) remoteStale = true
  }
  if (local.some((r) => !seen.has(keyOf(r)))) remoteStale = true
  return { toLocal, remoteStale }
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}
