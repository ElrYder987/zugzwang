// Auswertung einer analysierten Partie für das Review: Zeitverbrauch, Schlüsselmomente, Trainer-Zusammenfassung.
import type { GameAnalysis, MoveReview } from './analyze'
import { phaseOf } from './analyze'

export interface KeyMoment {
  ply: number
  loss: number
  san: string
  bestSan: string | null
  moveNumber: number
}

export interface Insights {
  /** Sekunden, die jeder Zug gekostet hat (null ohne Uhrdaten) */
  spent: (number | null)[]
  avgSpentMe: number | null
  fastBlunders: number
  longestThink: { ply: number; sec: number } | null
  keyMoments: KeyMoment[]
  summary: string
}

/** Inkrement aus einer chess.com-Zeitkontrolle wie "600+5". */
export function incrementOf(timeControl: string | undefined): number {
  const m = /\+(\d+)/.exec(timeControl ?? '')
  return m ? Number(m[1]) : 0
}

export function timeSpent(moves: MoveReview[], startSec: number | null, inc: number): (number | null)[] {
  return moves.map((m, i) => {
    if (m.clockSec === null) return null
    const prev = i >= 2 ? moves[i - 2].clockSec : startSec
    if (prev === null) return null
    return Math.max(0, Math.round((prev - m.clockSec + inc) * 10) / 10)
  })
}

const BAD = new Set(['mistake', 'blunder', 'miss'])

export function gameInsights(a: GameAnalysis, me: 'white' | 'black', timeControl?: string): Insights {
  const moves = a.moves
  const base = Number(/^(\d+)/.exec(timeControl ?? '')?.[1] ?? NaN)
  const spent = timeSpent(moves, Number.isFinite(base) ? base : null, incrementOf(timeControl))
  const mine = moves.filter((m) => m.color === me)
  const mySpent = mine.map((m) => spent[m.ply]).filter((x): x is number => x !== null)
  const avgSpentMe = mySpent.length ? mySpent.reduce((s, x) => s + x, 0) / mySpent.length : null
  const fastBlunders = mine.filter((m) => BAD.has(m.label) && (spent[m.ply] ?? 99) < 5).length
  let longestThink: Insights['longestThink'] = null
  for (const m of mine) {
    const s = spent[m.ply]
    if (s !== null && (!longestThink || s > longestThink.sec)) longestThink = { ply: m.ply, sec: s }
  }
  const keyMoments = mine
    .filter((m) => BAD.has(m.label))
    .sort((x, y) => y.loss - x.loss)
    .slice(0, 3)
    .sort((x, y) => x.ply - y.ply)
    .map((m) => ({ ply: m.ply, loss: m.loss, san: m.san, bestSan: m.bestSan, moveNumber: Math.floor(m.ply / 2) + 1 }))

  return { spent, avgSpentMe, fastBlunders, longestThink, keyMoments, summary: coachSummary(a, me, mine, fastBlunders) }
}

function coachSummary(a: GameAnalysis, me: 'white' | 'black', mine: MoveReview[], fastBlunders: number): string {
  const c = a.labelCounts[me]
  const good = (c.brilliant ?? 0) + (c.great ?? 0) + (c.best ?? 0) + (c.excellent ?? 0)
  const bad = mine.filter((m) => m.label === 'blunder')
  const parts: string[] = []
  if (a.accuracy >= 85) parts.push('Sehr saubere Partie.')
  else if (a.accuracy >= 70) parts.push('Solide gespielt.')
  else parts.push('Eine wilde Partie.')
  if (c.brilliant) parts.push(c.brilliant === 1 ? 'Ein Brilliant Move!' : `${c.brilliant} Brilliant Moves!`)
  else if (c.great) parts.push(c.great === 1 ? 'Ein Great Move dabei.' : `${c.great} Great Moves dabei.`)
  if (good) parts.push(`${good} von ${mine.length} Zügen waren bester oder ausgezeichneter Zug.`)
  if (bad.length) {
    const phases = new Set(bad.map((m) => phaseOf(m.fenBefore, m.ply)))
    const phase = phases.size === 1 ? { opening: 'in der Eröffnung', middlegame: 'im Mittelspiel', endgame: 'im Endspiel' }[[...phases][0]] : 'verteilt über die Partie'
    parts.push(`Dabei ${bad.length === 1 ? 'ein Blunder' : `${bad.length} Blunder`}, ${phase}.`)
  } else parts.push('Kein einziger Blunder.')
  if (fastBlunders) parts.push(`${fastBlunders === 1 ? 'Ein Fehler kam' : `${fastBlunders} Fehler kamen`} in unter 5 Sekunden: hier hilft der Blunder-Check.`)
  return parts.join(' ')
}

export function formatSec(s: number): string {
  if (s < 60) return `${s.toFixed(s < 10 ? 1 : 0).replace('.', ',')} s`
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')} min`
}
