import { describe, expect, it } from 'vitest'
import { isLight, knightDistance, knightMoves, queenAttacks, trackPieces } from '../vision'
import { hangingPieces } from '../hanging'

describe('Brettblick', () => {
  it('kennt Feldfarben', () => {
    expect(isLight('a1')).toBe(false)
    expect(isLight('h1')).toBe(true)
    expect(isLight('e4')).toBe(true)
    expect(isLight('d4')).toBe(false)
  })
  it('kennt Springerzüge', () => {
    expect(knightMoves('a1').sort()).toEqual(['b3', 'c2'])
    expect(knightMoves('e4')).toHaveLength(8)
  })
  it('findet kürzeste Springerwege', () => {
    expect(knightDistance('a1', 'b3')).toBe(1)
    expect(knightDistance('a1', 'h8')).toBe(6)
    expect(knightDistance('a1', 'b2')).toBe(4)
  })
  it('meidet von der Dame angegriffene Felder', () => {
    const forbidden = queenAttacks('d4')
    expect(forbidden.has('d8')).toBe(true)
    expect(knightDistance('b1', 'g8', forbidden)).toBeGreaterThanOrEqual(knightDistance('b1', 'g8'))
    // e2 -> c3 ist 1 Zug, aber c3 wird von der Dame auf d4 angegriffen
    expect(knightDistance('e2', 'c3')).toBe(1)
    expect(knightDistance('e2', 'c3', forbidden)).toBe(-1)
  })
  it('findet hängende Figuren', () => {
    // Schwarzer Springer d4 greift die gedeckte Dame f3 an
    expect(hangingPieces('r1bqkb1r/pppp1ppp/5n2/4p3/2BnP3/2N2Q2/PPPP1PPP/R1B1K1NR w KQkq - 5 5', 'w')).toEqual(['f3'])
  })
})

describe('Blindpartie', () => {
  it('verfolgt Figuren inklusive Rochade und Schlagen', () => {
    const t = trackPieces(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'O-O', 'Nxe4'])
    const find = (start: string) => t.find((x) => x.start === start)
    expect(find('g1')?.end).toBe('f3')
    expect(find('h1')?.end).toBe('f1')
    expect(find('e1')?.end).toBe('g1')
    expect(find('g8')?.end).toBe('e4')
    expect(find('e2')).toBeUndefined() // geschlagen
  })
})
