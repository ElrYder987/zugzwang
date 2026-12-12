import { describe, expect, it } from 'vitest'
import type { StoredGame } from '../db'
import { findBlunderSpots, findScenarios } from '../fromgames'
import { checkGoal } from '../goals'

const F = (side: 'w' | 'b') => `4k3/8/8/8/8/8/8/4K3 ${side} - - 0 1`
function game(wins: number[], result: StoredGame['result'], labels: Record<number, string> = {}): StoredGame {
  // Partie mit Weiß; wins = Gewinnchance von Weiß nach jedem Halbzug
  const moves = wins.map((w, ply) => ({
    ply, color: ply % 2 === 0 ? 'white' : 'black', san: 'x', uci: '', from: '', to: '', fenBefore: F(ply % 2 === 0 ? 'w' : 'b'), fenAfter: F(ply % 2 === 0 ? 'b' : 'w'),
    evalWhite: { cp: 0 }, winWhite: w, loss: 0, label: labels[ply] ?? 'good', bestUci: null, bestSan: null, clockSec: null,
  }))
  return { id: 'g', url: '', pgn: '', endTime: 1, timeClass: 'rapid', timeControl: '600', color: 'white', opponent: 'x', opponentRating: 0, rating: 0, result, rated: true, analysis: { moves } as never }
}

describe('Training aus eigenen Partien', () => {
  it('findet nicht verwertete Gewinnstellungen und schlechte Stellungen', () => {
    const wins = Array.from({ length: 30 }, (_, i) => (i === 13 ? 90 : i === 21 ? 25 : 50))
    const s = findScenarios([game(wins, 'loss')])
    expect(s.find((x) => x.kind === 'convert')?.ply).toBe(14)
    expect(s.find((x) => x.kind === 'hold')?.ply).toBe(22)
    expect(findScenarios([game(wins, 'win')]).some((x) => x.kind === 'convert')).toBe(false)
  })
  it('findet Blunder-Ausschnitte', () => {
    const wins = Array.from({ length: 20 }, () => 50)
    expect(findBlunderSpots([game(wins, 'loss', { 10: 'blunder' })])[0]).toMatchObject({ startPly: 4, blunderPly: 10 })
  })
  it('bewertet Verwerten und Verteidigen', () => {
    const fen = '4k3/8/8/8/8/8/8/R3K3 b - - 0 1'
    expect(checkGoal('convert', fen, 'w', 3, 20, 1200).state).toBe('success')
    expect(checkGoal('convert', fen, 'w', 3, 20, 100).state).toBe('failed')
    expect(checkGoal('hold', fen, 'w', 15, 15, -200).state).toBe('success')
    expect(checkGoal('hold', fen, 'w', 3, 15, -700).state).toBe('failed')
  })
})
