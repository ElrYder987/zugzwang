// Import von chess.com, Analyse und Erzeugung der Trainingskarten.
import { analyzeGame } from './analyze'
import { fetchRecentGames } from './chesscom'
import { db, type TrainingCard } from './db'
import { newCard } from './srs'
import { createBrowserEngine, type ChessEngine } from './uci'

let engine: ChessEngine | null = null
export function getEngine(): ChessEngine {
  engine ??= createBrowserEngine()
  return engine
}

/** Lädt neue Partien und gibt zurück, wie viele neu waren. */
export async function importGames(username: string, months: number, onProgress?: (done: number, total: number) => void): Promise<number> {
  const games = await fetchRecentGames(username, months, onProgress)
  const existing = new Set(await db.games.toCollection().primaryKeys())
  const fresh = games.filter((g) => !existing.has(g.id))
  await db.games.bulkPut(fresh)
  return fresh.length
}

export interface AnalyzeProgress {
  game: number
  games: number
  position: number
  positions: number
}

/** Analysiert alle noch nicht analysierten Partien (neueste zuerst) und legt Fehlerkarten an. */
export async function analyzePending(onProgress?: (p: AnalyzeProgress) => void, shouldStop?: () => boolean): Promise<number> {
  const pending = (await db.games.orderBy('endTime').reverse().toArray()).filter((g) => !g.analysis)
  let done = 0
  for (const g of pending) {
    if (shouldStop?.()) break
    const analysis = await analyzeGame(g, getEngine(), {
      onProgress: (position, positions) => onProgress?.({ game: done + 1, games: pending.length, position, positions }),
    })
    const cards: TrainingCard[] = analysis.mistakes.map((m) => ({ ...m, card: newCard(), reviews: 0, lapses: 0 }))
    await db.transaction('rw', db.games, db.cards, async () => {
      await db.games.update(g.id, { analysis, analyzedAt: Date.now() })
      for (const c of cards) if (!(await db.cards.get(c.id))) await db.cards.put(c)
    })
    done++
  }
  return done
}
