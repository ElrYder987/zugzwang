import { describe, expect, it } from 'vitest'
import { loadPosition, positions, pvText, START_FEN, prevMove } from '../board'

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

describe('prevMove', () => {
  const pgn = '1. e4 e5 2. Nf3 Nc6 *'
  it('liefert den Zug davor', () => {
    expect(prevMove(pgn, 3, 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3')).toBeNull()
    expect(prevMove(pgn, 3, 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2')).toEqual({ from: 'g1', to: 'f3', san: 'Nf3' })
  })
  it('erster Zug und kaputte Partie', () => {
    expect(prevMove(pgn, 0, '')).toBeNull()
    expect(prevMove('Unsinn', 2, '')).toBeNull()
  })
})
