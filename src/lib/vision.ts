import { Chess } from 'chess.js'
// Hilfsfunktionen für Brettblick-Übungen.
export const FILES = 'abcdefgh'

export function squareName(file: number, rank: number): string {
  return `${FILES[file]}${rank + 1}`
}

export function parseSquare(sq: string): [number, number] {
  return [FILES.indexOf(sq[0]), Number(sq[1]) - 1]
}

export function isLight(sq: string): boolean {
  const [f, r] = parseSquare(sq)
  return (f + r) % 2 === 1
}

export function randomSquare(random = Math.random): string {
  return squareName(Math.floor(random() * 8), Math.floor(random() * 8))
}

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]

export function knightMoves(sq: string): string[] {
  const [f, r] = parseSquare(sq)
  return KNIGHT.map(([df, dr]) => [f + df, r + dr]).filter(([a, b]) => a >= 0 && a < 8 && b >= 0 && b < 8).map(([a, b]) => squareName(a, b))
}

/** Felder, die eine Dame auf `q` angreift (leeres Brett). */
export function queenAttacks(q: string): Set<string> {
  const [f, r] = parseSquare(q)
  const out = new Set<string>()
  for (const [df, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    let a = f + df
    let b = r + dr
    while (a >= 0 && a < 8 && b >= 0 && b < 8) {
      out.add(squareName(a, b))
      a += df
      b += dr
    }
  }
  return out
}

/** Kürzester Springerweg (Anzahl Züge), optional ohne verbotene Felder. -1 wenn unerreichbar. */
export function knightDistance(from: string, to: string, forbidden: Set<string> = new Set()): number {
  if (from === to) return 0
  const seen = new Set([from])
  let frontier = [from]
  for (let d = 1; d < 64; d++) {
    const next: string[] = []
    for (const s of frontier) {
      for (const m of knightMoves(s)) {
        if (forbidden.has(m) || seen.has(m)) continue
        if (m === to) return d
        seen.add(m)
        next.push(m)
      }
    }
    if (!next.length) return -1
    frontier = next
  }
  return -1
}

/** Alle Schachgebote und Schlagzüge der Seite am Zug. */
export function forcingMoves(fen: string): { uci: string; san: string; kind: 'check' | 'capture' | 'both' }[] {
  const c = new Chess(fen)
  return c.moves({ verbose: true })
    .filter((m) => m.san.includes('+') || m.san.includes('#') || m.isCapture() || m.isEnPassant())
    .filter((m) => !m.promotion || m.promotion === 'q')
    .map((m) => {
      const check = m.san.includes('+') || m.san.includes('#')
      const cap = m.isCapture() || m.isEnPassant()
      return { uci: m.from + m.to, san: m.san, kind: check && cap ? 'both' : check ? 'check' : 'capture' }
    })
}


/**
 * Blindpartie: verfolgt eine Figur durch eine Zugfolge ab der Grundstellung.
 * Gibt für jede bewegte und nicht geschlagene Figur Startfeld und Endfeld zurück.
 */
export function trackPieces(sans: string[]): { start: string; end: string; type: string; color: 'w' | 'b'; moves: number }[] {
  const c = new Chess()
  const where = new Map<string, string>() // aktuelles Feld -> Startfeld
  const count = new Map<string, number>() // Startfeld -> Anzahl Züge
  for (const m of sans) {
    const mv = c.move(m)
    const origin = where.get(mv.from) ?? mv.from
    where.delete(mv.from)
    where.delete(mv.to) // geschlagene Figur ist weg
    where.set(mv.to, origin)
    count.set(origin, (count.get(origin) ?? 0) + 1)
    if (mv.isKingsideCastle() || mv.isQueensideCastle()) {
      const rank = mv.color === 'w' ? '1' : '8'
      const [rf, rt] = mv.isKingsideCastle() ? ['h', 'f'] : ['a', 'd']
      const rOrigin = where.get(rf + rank) ?? rf + rank
      where.delete(rf + rank)
      where.set(rt + rank, rOrigin)
    }
  }
  const out: { start: string; end: string; type: string; color: 'w' | 'b'; moves: number }[] = []
  for (const [end, start] of where) {
    if (start === end) continue
    const p = c.get(end as never)
    if (p) out.push({ start, end, type: p.type, color: p.color, moves: count.get(start) ?? 1 })
  }
  return out
}
