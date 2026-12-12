import { describe, expect, it } from 'vitest'
import { loadPosition, positions, pvText, START_FEN } from '../board'

describe('Analysebrett', () => {
  it('FEN laden', () => {
    const r = loadPosition('8/8/8/7k/8/1P6/8/6K1 w - - 0 1')
    expect(r?.moves).toEqual([])
    expect(r?.fen.startsWith('8/8/8/7k')).toBe(true)
  })
  it('PGN laden', () => {
    const r = loadPosition('1. e4 e5 2. Nf3 Nc6')
    expect(r?.fen).toBe(START_FEN)
    expect(r?.moves).toEqual(['e2e4', 'e7e5', 'g1f3', 'b8c6'])
    expect(positions(r!.fen, r!.moves).map((p) => p.san)).toEqual([null, 'e4', 'e5', 'Nf3', 'Nc6'])
  })
  it('Unsinn', () => { expect(loadPosition('hallo')).toBeNull() })
  it('Variante', () => {
    expect(pvText(START_FEN, ['e2e4', 'e7e5', 'g1f3'])).toBe('1. e4 e5 2. Sf3')
    const afterE4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    expect(pvText(afterE4, ['g8f6', 'e4e5'])).toBe('1… Sf6 2. e5')
  })
})
