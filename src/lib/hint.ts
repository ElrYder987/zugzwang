// Tipp vor der Lösung: welche Figur ziehen und welche Art Zug gesucht ist, ohne das Zielfeld zu verraten.
import { Chess } from 'chess.js'

const PIECE: Record<string, string> = { p: 'einem Bauern', n: 'dem Springer', b: 'dem Läufer', r: 'dem Turm', q: 'der Dame', k: 'dem König' }

export interface Hint {
  /** Feld der Figur, die ziehen soll */
  square: string
  text: string
}

export function hintFor(fen: string, uci: string): Hint | null {
  let c: Chess
  try { c = new Chess(fen) } catch { return null }
  const piece = c.get(uci.slice(0, 2) as never)
  if (!piece) return null
  let mv
  try { mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined }) } catch { return null }
  const who = `Zieh mit ${PIECE[piece.type]}`
  let kind: string
  if (c.isCheckmate()) kind = 'Damit ist es Matt.'
  else if (mv.promotion) kind = 'Der Bauer wird umgewandelt.'
  else if (mv.san.includes('+') && mv.captured) kind = 'Der Zug schlägt etwas und gibt Schach.'
  else if (mv.san.includes('+')) kind = 'Der Zug gibt Schach.'
  else if (mv.captured) kind = 'Der Zug schlägt etwas.'
  else kind = 'Es ist ein ruhiger Zug ohne Schlag und ohne Schach. Frag dich: Was droht der Gegner, und was verbessert der Zug?'
  return { square: uci.slice(0, 2), text: `${who} (markiert). ${kind}` }
}
