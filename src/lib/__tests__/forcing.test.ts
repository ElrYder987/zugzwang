import { describe, expect, it } from 'vitest'
import { forcingMoves } from '../vision'

describe('forcingMoves', () => {
  it('findet Schach und Schlag', () => {
    // Weiß: Qh5 kann f7 schlagen (mit Schach), Bc4 nichts zu schlagen
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 2 3'
    const m = forcingMoves(fen)
    const sans = m.map((x) => x.san)
    expect(sans).toContain('Qxf7#')
    expect(sans).toContain('Qxe5+')
    expect(m.find((x) => x.san === 'Qxf7#')?.kind).toBe('both')
    expect(sans.every((s) => s.includes('x') || s.includes('+') || s.includes('#'))).toBe(true)
  })
  it('Startstellung hat keine', () => {
    expect(forcingMoves('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')).toEqual([])
  })
})
