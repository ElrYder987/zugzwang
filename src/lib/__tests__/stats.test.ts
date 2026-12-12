import { describe, expect, it } from 'vitest'
import type { StoredGame } from '../db'
import { computeStats, endReason, scorePct, shortOpening, statTips } from '../stats'

const pgn = (opening: string, term: string) => `[ECOUrl "https://www.chess.com/openings/${opening}"]\n[Termination "${term}"]\n\n1. e4 e5 *`
const game = (i: number, color: 'white' | 'black', result: StoredGame['result'], opening: string, term: string): StoredGame => ({
  id: `g${i}`, url: '', pgn: pgn(opening, term), endTime: i, timeClass: 'rapid', timeControl: '600', color, opponent: 'x', opponentRating: 600, rating: 550 + i, result, rated: true,
})

describe('Statistik', () => {
  it('liest Eröffnung und Partieende', () => {
    expect(shortOpening(pgn('Italian-Game-Two-Knights-Defense-4.d3', ''))).toBe('Italian Game')
    expect(endReason(pgn('x', 'ElrYder won by checkmate'))).toBe('matt')
    expect(endReason(pgn('x', 'Gegner won on time'))).toBe('zeit')
    expect(endReason(pgn('x', 'Game drawn by repetition'))).toBe('remis')
  })
  it('zählt Ergebnisse, Eröffnungen und gibt Hinweise', () => {
    const games = [
      ...Array.from({ length: 5 }, (_, i) => game(i, 'white', 'loss', 'Italian-Game', 'Gegner won on time')),
      game(10, 'white', 'win', 'Italian-Game', 'ElrYder won by checkmate'),
      game(11, 'black', 'draw', 'Caro-Kann-Defense', 'Game drawn by agreement'),
    ]
    const s = computeStats(games)
    expect(s.all).toEqual({ games: 7, win: 1, draw: 1, loss: 5 })
    expect(s.openings[0]).toMatchObject({ name: 'Italian Game', color: 'white' })
    expect(scorePct(s.openings[0].tally)).toBe(17)
    expect(s.lossesBy.zeit).toBe(5)
    expect(s.ratings.length).toBe(7)
    const tips = statTips(s).join(' ')
    expect(tips).toContain('Zeitüberschreitung')
    expect(tips).toContain('Italian Game')
  })
})
