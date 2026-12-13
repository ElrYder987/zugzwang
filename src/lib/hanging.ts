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

const NAME: Record<string, string> = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' }
const art = (t: string) => (t === 'q' ? 'die' : 'der')

/** Ein Satz, warum die Figur auf `sq` hängt oder nicht. Gleiche Regeln wie hangingPieces. */
export function hangingReason(fen: string, sq: Square, color: Color): string {
  const c = new Chess(fen)
  const p = c.get(sq)
  const side = color === 'w' ? 'weiße' : 'schwarze'
  if (!p || p.color !== color) return `Auf ${sq} steht keine ${side} Figur.`
  const who = `${art(p.type) === 'die' ? 'Die' : 'Der'} ${NAME[p.type]} auf ${sq}`
  if (p.type === 'p' || p.type === 'k') return `${who}: Pawns und der King zählen in dieser Übung nicht.`
  const opp: Color = color === 'w' ? 'b' : 'w'
  const attackers = c.attackers(sq, opp)
  const defended = c.isAttacked(sq, color)
  if (!attackers.length) return `${who} wird von nichts angegriffen, hängt also nicht.${defended ? '' : ' Ungedeckt bleibt die Figur aber ein mögliches Ziel.'}`
  const cheapest = attackers.map((a) => ({ a, t: c.get(a)!.type })).sort((x, y) => (VALUE[x.t] || 100) - (VALUE[y.t] || 100))[0]
  const by = `${cheapest.t === 'q' ? 'von der' : 'vom'} ${NAME[cheapest.t]} auf ${cheapest.a}`
  if (!defended) return `${who} wird ${by} angegriffen und ist nicht gedeckt: Die Figur hängt.`
  if ((VALUE[cheapest.t] || 100) < VALUE[p.type]) return `${who} wird ${by} angegriffen. Der Angreifer ist weniger wert, also hängt die Figur, obwohl sie gedeckt ist.`
  return `${who} wird ${by} angegriffen, ist aber gedeckt: Die Figur hängt nicht.`
}
