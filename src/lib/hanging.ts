// Findet hängende Figuren: angegriffen und gar nicht oder nur durch billigere Angreifer schlecht gedeckt.
import { Chess, SQUARES, type Color, type Square } from 'chess.js'

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

/**
 * Figuren der Farbe `color`, die der Gegner mit Gewinn schlagen könnte:
 * ungedeckt angegriffen, oder von einer billigeren Figur angegriffen.
 * Bauern und König zählen nicht.
 */
export function hangingPieces(fen: string, color: Color): Square[] {
  const c = new Chess(fen)
  const opp: Color = color === 'w' ? 'b' : 'w'
  const out: Square[] = []
  for (const sq of SQUARES) {
    const p = c.get(sq)
    if (!p || p.color !== color || p.type === 'k' || p.type === 'p') continue
    const attackers = c.attackers(sq, opp)
    if (!attackers.length) continue
    const defended = c.isAttacked(sq, color)
    const cheapest = Math.min(...attackers.map((a) => VALUE[c.get(a)?.type ?? 'k'] || 100))
    if (!defended || cheapest < VALUE[p.type]) out.push(sq)
  }
  return out
}
