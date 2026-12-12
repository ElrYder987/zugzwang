import { describe, expect, it } from 'vitest'
import { hintFor } from '../hint'

describe('hintFor', () => {
  it('Matt mit der Dame', () => {
    const h = hintFor('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 3', 'f3f7')
    expect(h?.square).toBe('f3')
    expect(h?.text).toContain('Dame')
    expect(h?.text).toContain('Matt')
  })
  it('ruhiger Zug', () => {
    const h = hintFor('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'g1f3')
    expect(h?.text).toContain('Springer')
    expect(h?.text).toContain('ruhiger Zug')
  })
  it('ungültig', () => { expect(hintFor('8/8/8/8/8/8/8/8 w - - 0 1', 'e2e4')).toBeNull() })
})
