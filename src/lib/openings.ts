// Eröffnungstrainer: Repertoire-Linien als Zugfolgen, Wiederholung nach FSRS, Abgleich mit eigenen Partien.
import { Chess } from 'chess.js'
import { REPERTOIRE, type OpeningLine } from '../openings/repertoire'
import { getSetting, setSetting } from './db'
import { newCard, review, reviveCard, type Card, type Outcome } from './srs'

export interface PreparedLine extends OpeningLine {
  uci: string[]
  san: string[]
  fens: string[]
}

export function prepare(line: OpeningLine): PreparedLine {
  const c = new Chess()
  const uci: string[] = []
  const san: string[] = []
  const fens = [c.fen()]
  for (const m of line.moves.split(' ')) {
    const mv = c.move(m)
    uci.push(`${mv.from}${mv.to}${mv.promotion ?? ''}`)
    san.push(mv.san)
    fens.push(c.fen())
  }
  return { ...line, uci, san, fens }
}

export const LINES: PreparedLine[] = REPERTOIRE.map(prepare)

export async function getOpeningCards(): Promise<Record<string, Card>> {
  const raw = await getSetting('openingCards')
  const parsed: Record<string, Card> = raw ? JSON.parse(raw) : {}
  for (const k of Object.keys(parsed)) parsed[k] = reviveCard(parsed[k])
  return parsed
}

export async function gradeLine(id: string, outcome: Outcome): Promise<void> {
  const cards = await getOpeningCards()
  cards[id] = review(cards[id] ?? newCard(), outcome)
  await setSetting('openingCards', JSON.stringify(cards))
}

/** Normalisiert eine Stellung für Vergleiche (ohne Zugzähler). */
const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

export interface Deviation {
  gameId: string
  ply: number
  /** du bist abgewichen oder der Gegner hat etwas gespielt, das dein Repertoire nicht abdeckt */
  who: 'you' | 'opponent'
  played: string
  expected: string[]
  lineName: string
}

/**
 * Vergleicht die Züge einer Partie mit dem Repertoire der eigenen Farbe.
 * Gibt die erste Stelle zurück, an der die Partie das Repertoire verlässt.
 */
export function findDeviation(gameId: string, pgn: string, color: 'white' | 'black', lines = LINES): Deviation | null {
  const mine = lines.filter((l) => l.color === color)
  const c = new Chess()
  try {
    c.loadPgn(pgn)
  } catch {
    return null
  }
  const moves = c.history({ verbose: true })
  // Stellung -> erwartete Züge laut Repertoire
  const book = new Map<string, { san: Set<string>; name: string }>()
  for (const l of mine) {
    l.fens.slice(0, -1).forEach((f, i) => {
      const entry = book.get(key(f)) ?? { san: new Set<string>(), name: l.name }
      entry.san.add(l.san[i])
      book.set(key(f), entry)
    })
  }
  for (let i = 0; i < moves.length; i++) {
    const entry = book.get(key(moves[i].before))
    if (!entry) return null
    if (!entry.san.has(moves[i].san)) {
      const isMine = (moves[i].color === 'w') === (color === 'white')
      return { gameId, ply: i, who: isMine ? 'you' : 'opponent', played: moves[i].san, expected: [...entry.san], lineName: entry.name }
    }
  }
  return null
}

/** Eröffnungsname aus dem chess.com-PGN (Tag ECOUrl). */
export function openingName(pgn: string): string | null {
  const m = /\[ECOUrl "[^"]*\/openings\/([^"]+)"\]/.exec(pgn)
  if (!m) return null
  const parts = m[1].split('-')
  // Zugangaben am Ende abschneiden (z. B. "...-3.Bc4")
  const cut = parts.findIndex((p) => /^\d+\./.test(p))
  return (cut > 0 ? parts.slice(0, cut) : parts).join(' ').replace(/\.\.\./g, '')
}
