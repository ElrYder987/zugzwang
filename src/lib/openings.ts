// Eröffnungstrainer: Repertoire-Linien als Zugfolgen, Wiederholung nach FSRS, Abgleich mit eigenen Partien.
import { Chess } from 'chess.js'
import { playUci } from './analyze'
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

export interface Slip {
  lineId: string
  gameId: string
  ply: number
  played: string
  expected: string
  /** Unix-Sekunden der Partie */
  at: number
}

/**
 * Wo bist du in einer Partie von einer Repertoire-Linie abgewichen, die die Stellung abdeckt?
 * Nur echte Abweichungen: mindestens ein Zugpaar lang gefolgt, und keine andere eigene Linie
 * erlaubt den gespielten Zug in dieser Stellung.
 */
export function slipsInGame(game: { id: string; pgn: string; color: 'white' | 'black'; endTime: number }, lines = LINES): Slip[] {
  const mine = lines.filter((l) => l.color === game.color)
  if (!mine.length) return []
  const c = new Chess()
  try { c.loadPgn(game.pgn) } catch { return [] }
  const moves = c.history({ verbose: true })
  const me = game.color === 'white' ? 'w' : 'b'
  const out: Slip[] = []
  for (const l of mine) {
    let i = 0
    while (i < l.san.length && i < moves.length && moves[i].san === l.san[i]) i++
    if (i < 2 || i >= l.san.length || i >= moves.length || moves[i].color !== me) continue
    const pos = key(moves[i].before)
    const allowed = mine.some((o) => o.fens.slice(0, -1).some((f, j) => key(f) === pos && o.san[j] === moves[i].san))
    if (!allowed) out.push({ lineId: l.id, gameId: game.id, ply: i, played: moves[i].san, expected: l.san[i], at: game.endTime })
  }
  return out
}

export async function getSlips(): Promise<Record<string, Slip>> {
  const raw = await getSetting('openingSlips')
  return raw ? JSON.parse(raw) : {}
}

/**
 * Neue Partien prüfen: Weicht Jannis von einer Linie ab, die er schon gelernt hat, wird sie sofort
 * wieder fällig und die Abweichung gemerkt. So wird aus dem eigenen Eröffnungsfehler eine Wiederholung.
 * Gibt die Zahl der neu fälligen Linien zurück.
 */
export async function markSlips(games: { id: string; pgn: string; color: 'white' | 'black'; endTime: number }[], now = new Date()): Promise<number> {
  if (!games.length) return 0
  const [cards, slips] = await Promise.all([getOpeningCards(), getSlips()])
  let n = 0
  for (const g of games) {
    for (const s of slipsInGame(g)) {
      const card = cards[s.lineId]
      if (!card || !card.reps) continue
      if (slips[s.lineId] && slips[s.lineId].at >= s.at) continue
      slips[s.lineId] = s
      if (+card.due > +now) { cards[s.lineId] = { ...card, due: now }; n++ }
    }
  }
  await Promise.all([setSetting('openingCards', JSON.stringify(cards)), setSetting('openingSlips', JSON.stringify(slips))])
  return n
}

/** Führt der Zug in eine andere Linie des Repertoires? Dann ist er kein Fehler, nur eine andere Wahl. */
export function otherBookLine(fen: string, uci: string, ownId: string): string | null {
  const after = playUci(fen, uci)?.after
  if (!after) return null
  const key = after.split(' ').slice(0, 4).join(' ')
  // Nur Linien derselben Farbe: Eine Schwarz-Linie „Gegen 1.Nf3“ ist kein Weiß-Repertoire.
  const color = LINES.find((l) => l.id === ownId)?.color
  const hit = LINES.find((l) => l.id !== ownId && l.color === color && l.fens.some((f) => f.split(' ').slice(0, 4).join(' ') === key))
  return hit?.name ?? null
}
