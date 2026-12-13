// Analysebrett: Stellung aus FEN oder PGN laden, Varianten als UCI-Liste.
import { Chess } from 'chess.js'
import { playUci } from './analyze'
import { sanShow } from './explain'

export const START_FEN = new Chess().fen()

/** Liest FEN oder PGN. Gibt Startstellung und Züge (UCI) zurück, oder null. */
export function loadPosition(text: string): { fen: string; moves: string[] } | null {
  const t = text.trim()
  if (!t) return null
  try {
    const c = new Chess(t)
    return { fen: c.fen(), moves: [] }
  } catch { /* keine FEN */ }
  const c = new Chess()
  try { c.loadPgn(t) } catch { return null }
  const hist = c.history({ verbose: true })
  if (!hist.length) return null
  const start = hist[0].before
  return { fen: start, moves: hist.map((m) => m.from + m.to + (m.promotion ?? '')) }
}

/** Stellungen nach jedem Zug (Index 0 = Start). Bricht bei einem ungültigen Zug ab. */
export function positions(fen: string, moves: string[]): { fen: string; san: string | null }[] {
  const out: { fen: string; san: string | null }[] = [{ fen, san: null }]
  let pos = fen
  for (const u of moves) {
    const mv = playUci(pos, u)
    if (!mv) break
    pos = mv.after
    out.push({ fen: pos, san: mv.san })
  }
  return out
}

/** Engine-Variante als Text mit Zugnummern und deutschen Figurenbuchstaben. */
export function pvText(fen: string, pv: string[], max = 8): string {
  let pos = fen
  const out: string[] = []
  let num = Number(fen.split(' ')[5] ?? 1)
  let white = fen.split(' ')[1] === 'w'
  for (const [i, u] of pv.slice(0, max).entries()) {
    const mv = playUci(pos, u)
    if (!mv) break
    const san = sanShow(mv.san)
    out.push(white ? `${num}. ${san}` : i === 0 ? `${num}… ${san}` : san)
    if (!white) num++
    white = !white
    pos = mv.after
  }
  return out.join(' ')
}

/** Der Zug vor Halbzug `ply` einer Partie, aber nur, wenn er wirklich zu `fenBefore` führt. */
export function prevMove(pgn: string, ply: number, fenBefore: string): { from: string; to: string; san: string } | null {
  if (ply < 1) return null
  const c = new Chess()
  try { c.loadPgn(pgn) } catch { return null }
  const m = c.history({ verbose: true })[ply - 1]
  if (!m) return null
  const same = (a: string, b: string) => a.split(' ').slice(0, 4).join(' ') === b.split(' ').slice(0, 4).join(' ')
  return same(m.after, fenBefore) ? { from: m.from, to: m.to, san: m.san } : null
}
