// Taktik-Zyklen nach der Woodpecker-Methode (Smith/Tikkanen): ein festes Set von Aufgaben
// wird mehrmals durchgearbeitet. Ziel ist nicht Neues, sondern dass die Muster so sitzen,
// dass man sie in der Partie sofort sieht. Jeder Zyklus soll genauer und schneller werden.
import { getSetting, setSetting } from './db'
import { hashString } from './daily'
import { mainTheme, type Puzzle } from './puzzles'

export interface CycleAttempt {
  ok: boolean
  ms: number
}

export interface Cycle {
  started: string
  finished?: string
  results: Record<string, CycleAttempt>
}

export interface CycleSet {
  id: string
  created: string
  rating: number
  puzzles: Puzzle[]
  cycles: Cycle[]
}

const KEY = 'cycleSet'
export const SET_SIZES = [30, 50, 80] as const

/**
 * Stellt ein Set zusammen: etwas unter deiner Puzzle-Wertung (Woodpecker setzt auf viele leichte bis mittlere Aufgaben),
 * Motive gleichmäßig gemischt, fest nach seed. Zurück: nach Schwierigkeit aufsteigend.
 */
export function buildSet(pool: Puzzle[], rating: number, size: number, seed: string): Puzzle[] {
  const lo = rating - 300
  const hi = rating + 100
  const rank = (p: Puzzle) => hashString(seed + p.id)
  let candidates = pool.filter((p) => p.rating >= lo && p.rating <= hi)
  if (candidates.length < size) candidates = [...pool].sort((a, b) => Math.abs(a.rating - rating) - Math.abs(b.rating - rating)).slice(0, size * 3)
  // Nach Hauptmotiv gruppieren und reihum ziehen, damit kein Motiv das Set beherrscht.
  const groups = new Map<string, Puzzle[]>()
  for (const p of candidates) {
    const k = mainTheme(p) ?? 'mix'
    groups.set(k, [...(groups.get(k) ?? []), p])
  }
  for (const g of groups.values()) g.sort((a, b) => rank(a) - rank(b))
  const keys = [...groups.keys()].sort()
  const out: Puzzle[] = []
  const used = new Set<string>()
  for (let round = 0; out.length < size; round++) {
    let added = false
    for (const k of keys) {
      const p = groups.get(k)![round]
      if (p && !used.has(p.id) && out.length < size) {
        used.add(p.id)
        out.push(p)
        added = true
      }
    }
    if (!added) break
  }
  return out.sort((a, b) => a.rating - b.rating || a.id.localeCompare(b.id))
}

export interface CycleSummary {
  index: number
  done: number
  total: number
  correct: number
  accuracy: number
  totalMs: number
  avgMs: number
  finished: boolean
}

export function summarize(set: CycleSet, i: number): CycleSummary {
  const c = set.cycles[i]
  const res = Object.values(c.results)
  const correct = res.filter((r) => r.ok).length
  const totalMs = res.reduce((a, r) => a + r.ms, 0)
  return {
    index: i,
    done: res.length,
    total: set.puzzles.length,
    correct,
    accuracy: res.length ? correct / res.length : 0,
    totalMs,
    avgMs: res.length ? totalMs / res.length : 0,
    finished: !!c.finished,
  }
}

/** Nächste offene Aufgabe im laufenden Zyklus (oder null, wenn er fertig ist). */
export function nextPuzzle(set: CycleSet): Puzzle | null {
  const c = set.cycles[set.cycles.length - 1]
  if (!c || c.finished) return null
  return set.puzzles.find((p) => !c.results[p.id]) ?? null
}

/** Trägt ein Ergebnis ein; schließt den Zyklus, wenn alle Aufgaben erledigt sind. Zeit wird auf 3 Minuten gedeckelt. */
export function record(set: CycleSet, puzzleId: string, ok: boolean, ms: number, day: string): CycleSet {
  const cycles = set.cycles.map((c) => ({ ...c, results: { ...c.results } }))
  const c = cycles[cycles.length - 1]
  if (!c || c.finished) return set
  c.results[puzzleId] = { ok, ms: Math.min(ms, 180_000) }
  if (set.puzzles.every((p) => c.results[p.id])) c.finished = day
  return { ...set, cycles }
}

export function startCycle(set: CycleSet, day: string): CycleSet {
  return { ...set, cycles: [...set.cycles, { started: day, results: {} }] }
}

/** Empfehlung nach Woodpecker: Zyklen werden kürzer, Pausen dazwischen ebenfalls kurz halten. */
export function advice(set: CycleSet): string {
  const sums = set.cycles.map((_, i) => summarize(set, i)).filter((s) => s.finished)
  if (!sums.length) return 'Erster Durchgang: Nimm dir Zeit und rechne jede Aufgabe zu Ende. Genauigkeit zählt mehr als Tempo.'
  const last = sums[sums.length - 1]
  if (last.accuracy < 0.85) return `Durchgang ${last.index + 1} hatte ${Math.round(last.accuracy * 100)} % richtig. Wiederhole das Set, bis du über 85 % kommst, und lies bei Fehlern genau nach, warum die Lösung klappt.`
  if (sums.length >= 2 && last.avgMs > sums[sums.length - 2].avgMs) return 'Genau, aber langsamer als im Durchgang davor. Ziel im nächsten Durchgang: die Muster schneller erkennen, nicht neu ausrechnen.'
  if (last.avgMs < 15_000 && last.accuracy >= 0.9) return 'Das Set sitzt: über 90 % und unter 15 Sekunden pro Aufgabe. Zeit für ein neues, etwas schwereres Set.'
  return 'Gut. Starte den nächsten Durchgang möglichst bald, die Wiederholung in kurzen Abständen macht die Muster automatisch.'
}

export async function getCycleSet(): Promise<CycleSet | null> {
  const raw = await getSetting(KEY)
  return raw ? (JSON.parse(raw) as CycleSet) : null
}

export async function saveCycleSet(set: CycleSet | null): Promise<void> {
  await setSetting(KEY, set ? JSON.stringify(set) : '')
}

export function fmtTime(ms: number): string {
  const s = Math.round(ms / 1000)
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min` : `${s} s`
}
