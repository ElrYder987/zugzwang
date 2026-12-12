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

// Eigene Engine für die Analyse im Hintergrund, damit Bot-Partien und Puzzles nicht warten müssen.
let bgEngine: ChessEngine | null = null
export function getBackgroundEngine(): ChessEngine {
  bgEngine ??= createBrowserEngine()
  return bgEngine
}

let analyzing: Promise<number> | null = null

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
export function analyzePending(onProgress?: (p: AnalyzeProgress) => void, shouldStop?: () => boolean): Promise<number> {
  // Nie zwei Analysen gleichzeitig: Ein zweiter Aufruf hängt sich an die laufende an.
  analyzing ??= runAnalysis(onProgress, shouldStop).finally(() => { analyzing = null })
  return analyzing
}

async function runAnalysis(onProgress?: (p: AnalyzeProgress) => void, shouldStop?: () => boolean): Promise<number> {
  const pending = (await db.games.orderBy('endTime').reverse().toArray()).filter((g) => !g.analysis)
  let done = 0
  for (const g of pending) {
    if (shouldStop?.()) break
    const analysis = await analyzeGame(g, getBackgroundEngine(), {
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

/**
 * Ältere Analysen nutzten die Lichess-Schwellen (10/20/30). Auf die chess.com-Schwellen
 * (Excellent < 2, Good < 5, Inaccuracy < 10, Mistake < 20, Blunder) umrechnen, ohne neu zu analysieren.
 */
export async function migrateLabels(): Promise<void> {
  const KEEP = new Set(['brilliant', 'great', 'best', 'book', 'miss'])
  const games = await db.games.toArray()
  for (const g of games) {
    const a = g.analysis
    if (!a || a.labelsVersion === 2) continue
    const labelCounts: typeof a.labelCounts = { white: {}, black: {} }
    const counts = { inaccuracy: 0, mistake: 0, blunder: 0 }
    for (const m of a.moves) {
      if (!KEEP.has(m.label)) {
        m.label = m.loss >= 20 ? 'blunder' : m.loss >= 10 ? 'mistake' : m.loss >= 5 ? 'inaccuracy' : m.loss < 2 ? 'excellent' : 'good'
      }
      labelCounts[m.color][m.label] = (labelCounts[m.color][m.label] ?? 0) + 1
      if (m.color === g.color) {
        const sev = m.loss >= 20 ? 'blunder' : m.loss >= 10 ? 'mistake' : m.loss >= 5 ? 'inaccuracy' : null
        if (sev) counts[sev]++
      }
    }
    await db.games.update(g.id, { analysis: { ...a, labelCounts, counts, labelsVersion: 2 } })
  }
}
