// "Zug raten": Partien von Profis nachspielen und den nächsten Zug selbst finden.
// Stockfish vergleicht deinen Zug mit dem gespielten. So lernst du, wie starke Spieler denken.
import { Chess } from 'chess.js'
import { uciOf } from './analyze'

export interface GuessGame {
  id: string
  white: string
  black: string
  whiteElo?: string
  blackElo?: string
  result: string
  event?: string
  /** Stellung vor jedem Zug und der gespielte Zug */
  moves: { fen: string; uci: string; san: string }[]
  /** Ab diesem Halbzug wird geraten (Eröffnung läuft automatisch) */
  startPly: number
}

/** Teilt eine PGN-Datei mit mehreren Partien. */
export function splitPgn(text: string): string[] {
  return text
    .replace(/\r/g, '')
    .split(/\n\s*\n(?=\[Event )/)
    .map((s) => s.trim())
    .filter((s) => s.startsWith('['))
}

export function parseGuessGame(pgn: string, id: string, startPly = 16): GuessGame | null {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch {
    return null
  }
  const h = chess.getHeaders()
  const history = chess.history({ verbose: true })
  if (!history.length) return null
  const moves = history.map((m) => ({ fen: m.before, uci: uciOf(m), san: m.san }))
  return {
    id,
    white: h.White ?? '?',
    black: h.Black ?? '?',
    whiteElo: h.WhiteElo && h.WhiteElo !== '?' ? h.WhiteElo : undefined,
    blackElo: h.BlackElo && h.BlackElo !== '?' ? h.BlackElo : undefined,
    result: h.Result ?? '*',
    event: h.Event,
    moves,
    startPly: Math.min(startPly, Math.max(0, moves.length - 10)),
  }
}

/** Alle Partien einer Runde, die lang genug zum Raten sind (mindestens 30 Halbzüge). */
export function parseRound(text: string): GuessGame[] {
  return splitPgn(text)
    .map((p, i) => parseGuessGame(p, `r${i}`))
    .filter((g): g is GuessGame => !!g && g.moves.length >= 30)
}

/** Punkte für einen Rateversuch: 5 = genau der Partiezug, sonst nach Verlust an Gewinnchance. */
export function guessPoints(matched: boolean, lossPct: number): number {
  if (matched) return 5
  if (lossPct <= 2) return 4
  if (lossPct <= 5) return 3
  if (lossPct <= 10) return 2
  if (lossPct <= 20) return 1
  return 0
}

export function guessVerdict(points: number): string {
  return ['Patzer, das hätte viel gekostet.', 'Spielbar, aber deutlich schwächer.', 'Ordentlich, etwas schwächer als der Partiezug.', 'Gut! Fast so stark wie der Partiezug.', 'Stark! Genauso gut wie der Partiezug.', 'Volltreffer, genau der Partiezug!'][points] ?? ''
}

/** Klassiker für den Fall, dass Lichess nicht erreichbar ist (Partiezüge sind gemeinfrei). */
export const CLASSICS: { pgn: string; startPly: number; title: string }[] = [
  {
    title: 'Morphy gegen Herzog und Graf, Paris 1858',
    startPly: 8,
    pgn: `[Event "Paris Opera"]
[White "Paul Morphy"]
[Black "Herzog Karl / Graf Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
  },
]

export function classicGames(): GuessGame[] {
  return CLASSICS.map((c, i) => parseGuessGame(c.pgn, `classic-${i}`, c.startPly)).filter((g): g is GuessGame => !!g)
}
