// Tipp in Stufen, bevor die Lösung kommt:
//   Stufe 1: nur das Motiv (Matt, Schach, Schlag, Umwandlung oder ruhiger Zug).
//   Stufe 2: zusätzlich die Figur, die ziehen soll (wird auf dem Brett markiert).
//   Stufe 3 ist die Lösung selbst und liegt beim Aufrufer.
import { Chess } from 'chess.js'

const PIECE: Record<string, string> = { p: 'einem Bauern', n: 'dem Springer', b: 'dem Läufer', r: 'dem Turm', q: 'der Dame', k: 'dem König' }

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
    motif = 'Es gibt ein Matt in einem Zug. Prüfe jedes Schach.'
    kind = 'Damit ist es Matt.'
  } else if (mv.promotion) {
    motif = 'Ein Bauer kann umwandeln.'
    kind = 'Der Bauer wird umgewandelt.'
  } else if (check && mv.captured) {
    motif = 'Gesucht ist ein Schlagzug, der zugleich Schach gibt.'
    kind = 'Der Zug schlägt etwas und gibt Schach.'
  } else if (check) {
    motif = 'Gesucht ist ein Zug, der Schach gibt.'
    kind = 'Der Zug gibt Schach.'
  } else if (mv.captured) {
    motif = 'Gesucht ist ein Schlagzug. Was steht ungedeckt?'
    kind = 'Der Zug schlägt etwas.'
  } else {
    motif = 'Es ist ein ruhiger Zug ohne Schlag und ohne Schach. Frag dich: Was droht der Gegner, und was verbessert der Zug?'
    kind = motif
  }
  const square = uci.slice(0, 2)
  if (level === 1) return { level, square, text: motif }
  return { level, square, text: `Zieh mit ${PIECE[piece.type]} (markiert). ${kind}` }
}
