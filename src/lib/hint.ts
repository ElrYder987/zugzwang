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
  } else {
    motif = 'Es ist ein ruhiger Zug ohne Schlag und ohne Check. Frag dich: Was droht der Gegner, und was verbessert der Zug?'
    kind = motif
  }
  const square = uci.slice(0, 2)
  if (level === 1) return { level, square, text: motif }
  return { level, square, text: `Zieh mit ${PIECE[piece.type]} (markiert). ${kind}` }
}
