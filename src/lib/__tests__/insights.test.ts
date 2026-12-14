import { describe, expect, it } from 'vitest'
import { formatSec, gameInsights, incrementOf, timeSpent } from '../insights'
import type { GameAnalysis, MoveReview } from '../analyze'

const mv = (clockSec: number | null) => ({ clockSec }) as MoveReview

describe('Zeit pro Zug', () => {
  it('liest das Inkrement', () => {
    expect(incrementOf('600+5')).toBe(5)
    expect(incrementOf('600')).toBe(0)
  })
  it('rechnet Bedenkzeit pro Seite', () => {
    expect(timeSpent([mv(598), mv(597), mv(590), mv(580)], 600, 0)).toEqual([2, 3, 8, 17])
    expect(timeSpent([mv(600), mv(null)], 600, 5)).toEqual([5, null])
  })
  it('formatiert deutsch', () => {
    expect(formatSec(4.5)).toBe('4,5 s')
    expect(formatSec(75)).toBe('1:15 min')
  })
})

describe('Coach-Zusammenfassung', () => {
  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
  const m = (ply: number, label: string, winWhite: number) => ({ ply, color: ply % 2 === 0 ? 'white' : 'black', san: 'e4', label, winWhite, loss: 0, fenBefore: fen, clockSec: null, bestSan: null }) as unknown as MoveReview
  const game = (moves: MoveReview[], accuracy: number) => ({ accuracy, labelCounts: { white: {}, black: {} }, moves, plies: moves.length }) as unknown as GameAnalysis
  it('nennt teure Fehler, auch ohne Blunder', () => {
    const moves = [m(0, 'good', 50), m(2, 'mistake', 30), m(4, 'mistake', 15), m(6, 'good', 14)]
    const s = gameInsights(game(moves, 74), 'white').summary
    expect(s).not.toContain('Solide')
    expect(s).toContain('Kein Blunder, aber 2 teure Fehler.')
  })
  it('sagt, ab wann die Partie klar schlechter stand', () => {
    const moves = [m(0, 'good', 50), m(2, 'mistake', 8), m(4, 'good', 5), m(6, 'good', 3), m(8, 'good', 2)]
    expect(gameInsights(game(moves, 80), 'white').summary).toContain('Ab Zug 2 stand die Partie klar schlechter.')
  })
  it('bleibt bei einer sauberen Partie kurz', () => {
    const moves = [m(0, 'best', 50), m(2, 'best', 55)]
    expect(gameInsights(game(moves, 90), 'white').summary).toBe('Sehr saubere Partie. Kein einziger Blunder.')
  })
})
