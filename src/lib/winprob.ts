// Gewinnwahrscheinlichkeit aus einer Engine-Bewertung, Formel wie bei Lichess.
// So zählt ein Fehler bei ausgeglichener Stellung mehr als bei +8.

export type Score = { cp: number } | { mate: number }

const K = 0.00368208

/** Gewinnwahrscheinlichkeit in Prozent (0 bis 100) aus Sicht der Seite, deren Bewertung übergeben wird. */
export function winPercent(score: Score): number {
  if ('mate' in score) {
    if (score.mate > 0) return 100
    if (score.mate < 0) return 0
    return 0 // "mate 0": die Seite am Zug ist matt
  }
  const cp = Math.max(-1000, Math.min(1000, score.cp))
  return 50 + 50 * (2 / (1 + Math.exp(-K * cp)) - 1)
}

/** Dreht eine Bewertung auf die Sicht der anderen Seite. */
export function negate(score: Score): Score {
  return 'mate' in score ? { mate: -score.mate } : { cp: -score.cp }
}

export type Severity = 'inaccuracy' | 'mistake' | 'blunder'

/** Einstufung nach Verlust an Gewinnwahrscheinlichkeit (Prozentpunkte), Schwellen wie bei Lichess. */
export function classify(lossPct: number): Severity | null {
  if (lossPct >= 30) return 'blunder'
  if (lossPct >= 20) return 'mistake'
  if (lossPct >= 10) return 'inaccuracy'
  return null
}

/** Genauigkeit eines Zuges (0 bis 100) nach der Lichess-Formel. */
export function moveAccuracy(lossPct: number): number {
  const acc = 103.1668 * Math.exp(-0.04354 * Math.max(0, lossPct)) - 3.1669
  return Math.max(0, Math.min(100, acc))
}

/**
 * Gewinnwahrscheinlichkeit für die Seite, die gerade gezogen hat,
 * aus der Bewertung der nun ziehenden Seite. "mate 0" heißt: die ziehende Seite ist matt.
 */
export function winForMover(scoreOfSideToMove: Score): number {
  if ('mate' in scoreOfSideToMove && scoreOfSideToMove.mate === 0) return 100
  return winPercent(negate(scoreOfSideToMove))
}
