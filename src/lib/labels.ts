// Zugbewertung wie im chess.com-Review: Brilliant, Great, Best, Excellent, Good, Book, Inaccuracy, Mistake, Miss, Blunder.
// Schwellen in verlorener Gewinnwahrscheinlichkeit (Expected Points): Excellent < 2, Good < 5, Inaccuracy < 10, Mistake < 20, sonst Blunder.
import { Chess, type Square } from 'chess.js'

export type MoveLabel =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder'

export const LABELS: Record<MoveLabel, { name: string; symbol: string; color: string }> = {
  brilliant: { name: 'Brilliant', symbol: '!!', color: '#31d3cf' },
  great: { name: 'Great', symbol: '!', color: '#6aa6ff' },
  best: { name: 'Best', symbol: '★', color: '#4fd69c' },
  excellent: { name: 'Excellent', symbol: '+', color: '#9bd56a' },
  good: { name: 'Good', symbol: '✓', color: '#b6c2a2' },
  book: { name: 'Book', symbol: '≡', color: '#c9a27a' },
  inaccuracy: { name: 'Inaccuracy', symbol: '?!', color: '#f4d35e' },
  mistake: { name: 'Mistake', symbol: '?', color: '#ffa04d' },
  miss: { name: 'Miss', symbol: '✗', color: '#ff86b3' },
  blunder: { name: 'Blunder', symbol: '??', color: '#ff5468' },
}

export const LABEL_ORDER: MoveLabel[] = [
  'brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder',
]

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }

/**
 * Opfer: Eine Figur (mindestens Leichtfigur) steht nach dem Zug auf einem Feld, auf dem der Gegner
 * sie mit Gewinn schlagen kann, und der Zug hat nicht selbst gleich viel Material geschlagen.
 */
export function isSacrifice(fenAfter: string, to: string, captured?: string): boolean {
  const c = new Chess(fenAfter)
  const piece = c.get(to as Square)
  if (!piece || VALUE[piece.type] < 3 || piece.type === 'k') return false
  const moved = VALUE[piece.type]
  const taken = captured ? VALUE[captured] : 0
  if (taken >= moved - 1) return false
  const opp = piece.color === 'w' ? 'b' : 'w'
  const attackers = c.attackers(to as Square, opp)
  if (attackers.length === 0) return false
  const defended = c.isAttacked(to as Square, piece.color)
  const cheapest = Math.min(...attackers.map((sq) => VALUE[c.get(sq)?.type ?? 'k']))
  return !defended || cheapest < moved
}

export interface LabelInput {
  ply: number
  /** Verlust an Gewinnwahrscheinlichkeit des Zuges (Prozentpunkte) */
  loss: number
  /** Gespielter Zug entspricht dem Engine-Zug */
  isBest: boolean
  /** Gewinnwahrscheinlichkeit vor und nach dem Zug aus Sicht des Ziehenden */
  before: number
  after: number
  /** Abstand zwischen bestem und zweitbestem Zug in Prozentpunkten, falls bekannt */
  secondGap: number | null
  sacrifice: boolean
  /** Der Gegner hatte gerade einen groben Fehler gemacht (oder es gab ein Matt) */
  chanceAvailable: boolean
}

export function labelMove(m: LabelInput): MoveLabel {
  if (m.chanceAvailable && m.loss >= 10) return 'miss'
  if (m.loss >= 20) return 'blunder'
  if (m.loss >= 10) return 'mistake'
  if (m.loss >= 5) return 'inaccuracy'
  if (m.ply < 8 && m.loss < 5 && !m.sacrifice && Math.abs(m.before - 50) < 30) return 'book'
  if (m.isBest || m.loss < 1) {
    if (m.sacrifice && m.after >= 50 && m.before < 95) return 'brilliant'
    if (m.isBest && m.secondGap !== null && m.secondGap >= 20 && m.before < 95) return 'great'
    return 'best'
  }
  if (m.loss < 2) return 'excellent'
  return 'good'
}
