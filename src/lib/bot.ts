// Ein Übungsgegner mit einstellbarer Stärke auf Basis von Stockfish.
// Schwächere Stufen wählen öfter einen der schlechteren Kandidatenzüge, wie ein menschlicher Gegner.
import { Chess } from 'chess.js'
import type { ChessEngine } from './uci'

export interface BotLevel {
  id: string
  name: string
  rating: number
  depth: number
  /** Wahrscheinlichkeit, nicht den besten Zug zu spielen */
  slip: number
  /** Wahrscheinlichkeit für einen echten Patzer (zufälliger legaler Zug) */
  blunder: number
}

export const BOT_LEVELS: BotLevel[] = [
  { id: 'l1', name: 'Einsteiger', rating: 400, depth: 4, slip: 0.55, blunder: 0.15 },
  { id: 'l2', name: 'Vereinsneuling', rating: 700, depth: 6, slip: 0.4, blunder: 0.07 },
  { id: 'l3', name: 'Hobbyspieler', rating: 1000, depth: 8, slip: 0.28, blunder: 0.03 },
  { id: 'l4', name: 'Vereinsspieler', rating: 1300, depth: 10, slip: 0.16, blunder: 0.01 },
  { id: 'l5', name: 'Starker Amateur', rating: 1700, depth: 12, slip: 0.07, blunder: 0 },
]

export async function botMove(fen: string, level: BotLevel, engine: ChessEngine, random = Math.random): Promise<string | null> {
  const c = new Chess(fen)
  const legal = c.moves({ verbose: true })
  if (!legal.length) return null
  if (random() < level.blunder) {
    const m = legal[Math.floor(random() * legal.length)]
    return `${m.from}${m.to}${m.promotion ?? ''}`
  }
  const ev = await engine.evaluate(fen, level.depth, 2)
  if (ev.second?.move && random() < level.slip) return ev.second.move
  return ev.bestMove
}
