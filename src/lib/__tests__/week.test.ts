import { describe, expect, it } from 'vitest'
import type { StoredGame } from '../db'
import { weekReview } from '../week'

const NOW = Date.parse('2026-12-12T20:00:00Z') / 1000
const g = (daysAgo: number, result: StoredGame['result'], rating: number, blunders: number): StoredGame => ({
  id: `g${daysAgo}${result}`, url: '', pgn: '', endTime: NOW - daysAgo * 86400, timeClass: 'rapid', timeControl: '600', color: 'white', opponent: 'x', opponentRating: 0, rating, result, rated: true,
  analysis: { accuracy: 70, counts: { blunder: blunders, mistake: 0, inaccuracy: 0 } } as never,
})

describe('Wochenrückblick', () => {
  it('vergleicht mit der Vorwoche', () => {
    const games = [g(10, 'loss', 560, 3), g(9, 'loss', 550, 3), g(3, 'win', 570, 1), g(2, 'draw', 575, 1), g(1, 'loss', 579, 2)]
    const r = weekReview(games, { '2026-12-10': 50, '2026-12-11': 20, '2026-12-01': 30 }, NOW)
    expect(r.now).toMatchObject({ games: 3, win: 1, draw: 1, loss: 1, ratingDelta: 9, trainingDays: 2, xp: 70 })
    expect(r.lines[0]).toBe('3 Partien: 1 gewonnen, 1 remis, 1 verloren.')
    expect(r.lines.join(' ')).toContain('Weniger grobe Fehler: 1,3 pro Partie statt 3,0')
    expect(r.lines.join(' ')).toContain('An 2 von 7 Tagen')
  })
  it('ohne Partien', () => {
    expect(weekReview([], {}, NOW).lines).toEqual(['Diese Woche keine neuen Partien.', 'Diese Woche noch nicht in der App trainiert.'])
  })
})
