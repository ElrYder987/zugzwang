// Ziele für Spiel-Übungen gegen die Engine (Endspiele, Grundmatts).
import { Chess } from 'chess.js'
import type { Score } from './winprob'

export type Goal = 'mate' | 'promote' | 'draw' | 'win' | 'convert' | 'hold'

export type GoalState = 'running' | 'success' | 'failed'

export interface GoalCheck {
  state: GoalState
  reason?: string
}

/** Bewertung aus Sicht des Nutzers in Centipawns (Matt = ±10000). */
export function userCp(score: Score, userToMove: boolean): number {
  const raw = 'mate' in score ? (score.mate === 0 ? -10000 : Math.sign(score.mate) * (10000 - Math.abs(score.mate))) : score.cp
  return userToMove ? raw : -raw
}

/**
 * Prüft das Ziel nach einem Zug.
 * @param fen Stellung nach dem Zug
 * @param user Farbe des Nutzers
 * @param movesPlayed Anzahl Züge des Nutzers
 * @param cp Engine-Bewertung aus Sicht des Nutzers, falls bekannt
 * @param promoted ob der Nutzer gerade umgewandelt hat
 */
export function checkGoal(goal: Goal, fen: string, user: 'w' | 'b', movesPlayed: number, maxMoves: number, cp: number | null, promoted = false): GoalCheck {
  const c = new Chess(fen)
  const userToMove = c.turn() === user
  if (c.isCheckmate()) {
    return userToMove ? { state: 'failed', reason: 'Checkmate. Du hast verloren.' } : goal === 'draw' ? { state: 'success', reason: 'Sogar gewonnen!' } : { state: 'success', reason: 'Checkmate!' }
  }
  if (c.isDraw() || c.isStalemate()) {
    if (goal === 'draw' || goal === 'hold') return { state: 'success', reason: 'Draw gehalten.' }
    return { state: 'failed', reason: c.isStalemate() ? 'Stalemate! Achte darauf, dem King immer ein Feld zu lassen.' : 'Draw. Der Gewinn ist weg.' }
  }
  // Vorteil verwerten: aus einer Gewinnstellung einen entscheidenden Vorteil machen.
  if (goal === 'convert') {
    if (cp !== null && cp >= 1000) return { state: 'success', reason: 'Entscheidender Vorteil. Diese Stellung gewinnst du.' }
    if (cp !== null && cp < 150) return { state: 'failed', reason: 'Der Vorteil ist weg. Genau so gehen Gewinnpartien verloren.' }
    if (movesPlayed >= maxMoves) return cp !== null && cp >= 500 ? { state: 'success', reason: 'Vorteil gehalten und ausgebaut.' } : { state: 'failed', reason: `Nach ${maxMoves} Zügen ist der Vorteil nicht größer geworden.` }
    return { state: 'running' }
  }
  // Verteidigen: eine schlechtere Stellung nicht kippen lassen.
  if (goal === 'hold') {
    if (cp !== null && cp < -500) return { state: 'failed', reason: 'Die Stellung ist jetzt verloren.' }
    if (movesPlayed >= maxMoves) return { state: 'success', reason: `${maxMoves} Züge verteidigt, ohne dass die Stellung kippt.` }
    return { state: 'running' }
  }
  if (goal === 'draw') {
    if (cp !== null && cp < -300) return { state: 'failed', reason: 'Die Stellung ist jetzt verloren.' }
    if (movesPlayed >= maxMoves) return { state: 'success', reason: `${maxMoves} Züge gehalten, das Draw steht.` }
    return { state: 'running' }
  }
  if (cp !== null && cp < 300) return { state: 'failed', reason: 'Der Vorteil ist weg. Versuch es noch einmal.' }
  if ((goal === 'promote' || goal === 'win') && promoted && (cp === null || cp >= 500)) return { state: 'success', reason: 'Umgewandelt, der Gewinn ist sicher.' }
  if (goal === 'win' && cp !== null && cp >= 9000) return { state: 'success', reason: 'Das Checkmate ist nicht mehr aufzuhalten.' }
  if (movesPlayed >= maxMoves) return { state: 'failed', reason: `Nach ${maxMoves} Zügen ist das Ziel nicht erreicht. Versuch es mit einem Plan.` }
  return { state: 'running' }
}

/** Index des eigenen Zugs mit dem größten Bewertungsverlust. Ohne Bewertungen: der letzte Zug. */
export function culpritIndex(startCp: number | null, cps: (number | null)[]): number {
  let best = cps.length - 1
  let worst = -Infinity
  let prev = startCp
  cps.forEach((cp, i) => {
    if (prev !== null && cp !== null) {
      const drop = Math.max(-2000, Math.min(2000, prev)) - Math.max(-2000, Math.min(2000, cp))
      if (drop > worst) {
        worst = drop
        best = i
      }
    }
    if (cp !== null) prev = cp
  })
  return Math.max(0, best)
}

/** „+5,2“ aus Sicht des Nutzers. */
export function fmtCp(cp: number | null): string {
  if (cp === null) return '?'
  if (Math.abs(cp) >= 9000) return cp > 0 ? 'Mate für dich' : 'Mate gegen dich'
  const v = (cp / 100).toFixed(1).replace('.', ',')
  return cp > 0 ? `+${v}` : v
}
