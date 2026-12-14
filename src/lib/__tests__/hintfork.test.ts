import { describe, expect, it } from 'vitest'
import { hintFor } from '../hint'

describe('hintFor: Fork', () => {
  it('erkennt eine Pawn Fork als Zug, der zwei Figuren angreift', () => {
    const h = hintFor('4k3/pp4pp/8/3b1n2/8/4P3/PP3PPP/4R1K1 w - - 0 1', 'e3e4', 1)
    expect(h?.text).toContain('zwei Figuren')
    expect(hintFor('4k3/pp4pp/8/3b1n2/8/4P3/PP3PPP/4R1K1 w - - 0 1', 'e3e4', 2)?.text).toBe('Zieh mit einem Pawn (markiert). Der Zug greift zwei Figuren auf einmal an.')
  })
  it('nennt einen normalen ruhigen Zug ohne doppelten Satz', () => {
    const h = hintFor('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'g1f3', 2)
    expect(h?.text).toBe('Zieh mit dem Knight (markiert). Es ist ein ruhiger Zug ohne Schlag und ohne Check.')
  })
})
