import { describe, expect, it } from 'vitest'
import type { StoredGame } from '../db'
import { computeSkills, defaultGoal, forecast, weakest } from '../skills'

const F = (side: 'w' | 'b') => `4k3/8/8/8/8/8/8/4K3 ${side} - - 0 1`
function game(id: string, wins: number[], result: StoredGame['result'], blunders = 0): StoredGame {
  const moves = wins.map((w, ply) => ({
    ply, color: ply % 2 === 0 ? 'white' : 'black', san: 'x', uci: '', from: '', to: '', fenBefore: F(ply % 2 === 0 ? 'w' : 'b'), fenAfter: F(ply % 2 === 0 ? 'b' : 'w'),
    evalWhite: { cp: 0 }, winWhite: w, loss: 0, label: 'good', bestUci: null, bestSan: null, clockSec: null,
  }))
  return { id, url: '', pgn: '', endTime: 1, timeClass: 'rapid', timeControl: '600', color: 'white', opponent: 'x', opponentRating: 0, rating: 0, result, rated: true, analysis: { moves, counts: { blunder: blunders, mistake: 0, inaccuracy: 0 } } as never }
}

describe('Fähigkeiten', () => {
  it('erkennt schwaches Verwerten', () => {
    const up = Array.from({ length: 30 }, (_, i) => (i > 12 && i < 20 ? 92 : 50))
    const games = [1, 2, 3, 4, 5].map((i) => game(`g${i}`, up, i === 1 ? 'win' : 'loss', 2))
    const sk = computeSkills(games, 1040)
    const v = sk.find((k) => k.id === 'verwerten')!
    expect(v.score).toBe(20)
    expect(v.detail).toBe('1 von 5 Gewinnstellungen gewonnen')
    expect(sk.find((k) => k.id === 'blunder')!.score).toBe(40)
    expect(sk.find((k) => k.id === 'taktik')!.score).toBe(40)
    expect(weakest(sk)?.id).toBe('verwerten')
  })
  it('ohne Partien nur Taktik', () => {
    const sk = computeSkills([], 900)
    expect(sk.filter((k) => k.score !== null).map((k) => k.id)).toEqual(['taktik'])
  })
  it('rechnet das Ziel hoch', () => {
    const now = 100 * 86400
    const pts = Array.from({ length: 20 }, (_, i) => ({ t: now - (60 - i * 3) * 86400, r: 500 + i * 3 }))
    const f = forecast(pts, 700, now)
    expect(f.current).toBe(557)
    expect(f.perMonth).toBeCloseTo(30, 0)
    expect(f.months).toBeCloseTo(143 / 30, 0)
    expect(forecast(pts.slice(0, 3), 700, now).months).toBeNull()
    expect(defaultGoal(579)).toBe(750)
  })
})
