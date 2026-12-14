// Tipp in Stufen, bevor die Lösung kommt:
//   Stufe 1: nur das Motiv (Matt, Schach, Schlag, Umwandlung oder ruhiger Zug).
//   Stufe 2: zusätzlich die Figur, die ziehen soll (wird auf dem Brett markiert).
//   Stufe 3 ist die Lösung selbst und liegt beim Aufrufer.
import { Chess } from 'chess.js'

const PIECE: Record<string, string> = { p: 'einem Pawn', n: 'dem Knight', b: 'dem Bishop', r: 'dem Rook', q: 'der Queen', k: 'dem King' }

export type HintLevel = 1 | 2

export interface Hint {
  /** 1 = nur Motiv, 2 = Motiv und Figur */
  level: HintLevel
  /** Feld der Figur, die ziehen soll. Nur ab Stufe 2 markieren. */
  square: string
  text: string
}

export function hintFor(fen: string, uci: string, level: HintLevel = 2): Hint | null {
  let c: Chess
  try { c = new Chess(fen) } catch { return null }
  const piece = c.get(uci.slice(0, 2) as never)
  if (!piece) return null
  let mv
  try { mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined }) } catch { return null }
  const check = mv.san.includes('+')
  let motif: string
  let kind: string
  if (c.isCheckmate()) {
    motif = 'Es gibt ein Mate in 1. Prüfe jeden Check.'
    kind = 'Damit ist es Checkmate.'
  } else if (mv.promotion) {
    motif = 'Ein Pawn kann umwandeln.'
    kind = 'Der Pawn wird umgewandelt.'
  } else if (check && mv.captured) {
    motif = 'Gesucht ist ein Schlagzug, der zugleich Check gibt.'
    kind = 'Der Zug schlägt etwas und gibt Check.'
  } else if (check) {
    motif = 'Gesucht ist ein Zug, der Check gibt.'
    kind = 'Der Zug gibt Check.'
  } else if (mv.captured) {
    motif = 'Gesucht ist ein Schlagzug. Was kannst du mit Gewinn schlagen?'
    kind = 'Der Zug schlägt etwas.'
  } else if (forkTargets(c, mv.to, mv.color, piece.type) >= 2) {
    motif = 'Gesucht ist ein Zug, der zwei Figuren auf einmal angreift.'
    kind = 'Der Zug greift zwei Figuren auf einmal an.'
  } else {
    motif = 'Es ist ein ruhiger Zug ohne Schlag und ohne Check. Frag dich: Was droht der Gegner, und was verbessert der Zug?'
    kind = 'Es ist ein ruhiger Zug ohne Schlag und ohne Check.'
  }
  const square = uci.slice(0, 2)
  if (level === 1) return { level, square, text: motif }
  return { level, square, text: `Zieh mit ${PIECE[piece.type]} (markiert). ${kind}` }
}

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }

/** Wie viele gegnerische Figuren (keine Pawns) greift die gezogene Figur auf `to` lohnend an:
 *  wertvoller als sie selbst oder ungedeckt. */
function forkTargets(c: Chess, to: string, color: 'w' | 'b', type: string): number {
  const enemy = color === 'w' ? 'b' : 'w'
  let n = 0
  for (const row of c.board()) {
    for (const sq of row) {
      if (!sq || sq.color !== enemy || sq.type === 'p') continue
      if (!c.attackers(sq.square, color).includes(to as never)) continue
      const defended = c.attackers(sq.square, enemy).length > 0
      if (VALUE[sq.type] > VALUE[type] || !defended) n++
    }
  }
  return n
}
