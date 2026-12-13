import { describe, expect, it } from 'vitest'
import { hintFor } from '../hint'

describe('hintFor', () => {
  it('Checkmate mit der Queen', () => {
    const h = hintFor('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 3', 'f3f7')
    expect(h?.square).toBe('f3')
    expect(h?.text).toContain('Queen')
    expect(h?.text).toContain('Checkmate')
  })
  it('ruhiger Zug', () => {
    const h = hintFor('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'g1f3')
    expect(h?.text).toContain('Knight')
    expect(h?.text).toContain('ruhiger Zug')
  })
  it('ungültig', () => { expect(hintFor('8/8/8/8/8/8/8/8 w - - 0 1', 'e2e4')).toBeNull() })
})

describe('hintFor Stufe 1', () => {
  it('verrät die Figur nicht', () => {
    const h = hintFor('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 3', 'f3f7', 1)
    expect(h?.level).toBe(1)
    expect(h?.text).toContain('Mate in 1')
    expect(h?.text).not.toContain('Queen')
  })
  it('Schlagzug', () => {
    const h = hintFor('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'e4d5', 1)
    expect(h?.text).toContain('Schlagzug')
    expect(h?.text).not.toContain('Pawn')
  })
})
