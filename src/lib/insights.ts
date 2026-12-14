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
  // Teure Züge: alles ab Mistake. Ein Spiel ohne Blunder ist nicht automatisch solide.
  const costly = mine.filter((m) => m.label === 'blunder' || m.label === 'mistake' || m.label === 'miss')
  const parts: string[] = []
  if (a.accuracy >= 85 && !costly.length) parts.push('Sehr saubere Partie.')
  else if (a.accuracy >= 70 && costly.length <= 1) parts.push('Solide gespielt.')
  else if (costly.length >= 2) parts.push('Eine Partie mit teuren Fehlern.')
  else parts.push('Eine wilde Partie.')
  if (c.brilliant) parts.push(c.brilliant === 1 ? 'Ein Brilliant Move!' : `${c.brilliant} Brilliant Moves!`)
  else if (c.great) parts.push(c.great === 1 ? 'Ein Great Move dabei.' : `${c.great} Great Moves dabei.`)
  if (good) parts.push(`${good} von ${mine.length} Zügen waren bester oder ausgezeichneter Zug.`)
  if (bad.length) {
    const phases = new Set(bad.map((m) => phaseOf(m.fenBefore, m.ply)))
    const phase = phases.size === 1 ? { opening: 'in der Eröffnung', middlegame: 'im Mittelspiel', endgame: 'im Endspiel' }[[...phases][0]] : 'verteilt über die Partie'
    parts.push(`Dabei ${bad.length === 1 ? 'ein Blunder' : `${bad.length} Blunder`}, ${phase}.`)
  } else if (costly.length) parts.push(`Kein Blunder, aber ${costly.length === 1 ? 'ein teurer Fehler' : `${costly.length} teure Fehler`}.`)
  else parts.push('Kein einziger Blunder.')
  // Wer früh klar verloren steht, bekommt danach kaum noch Blunder angezeigt: Das muss man sagen.
  const winMe = (m: MoveReview) => (me === 'white' ? m.winWhite : 100 - m.winWhite)
  const lostAt = mine.find((m) => winMe(m) < 10)
  if (lostAt && mine.indexOf(lostAt) < mine.length - 2) {
    parts.push(`Ab Zug ${Math.floor(lostAt.ply / 2) + 1} stand die Partie klar schlechter. Danach wiegen Fehler weniger, weil kaum noch etwas zu verlieren ist.`)
  }
  if (fastBlunders) parts.push(`${fastBlunders === 1 ? 'Ein Fehler kam' : `${fastBlunders} Fehler kamen`} in unter 5 Sekunden: hier hilft der Blunder-Check.`)
  return parts.join(' ')
}

export function formatSec(s: number): string {
  if (s < 60) return `${s.toFixed(s < 10 ? 1 : 0).replace('.', ',')} s`
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')} min`
}
