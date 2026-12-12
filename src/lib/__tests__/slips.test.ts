import { describe, expect, it } from 'vitest'
import { slipsInGame } from '../openings'

const game = (pgn: string, color: 'white' | 'black' = 'white') => ({ id: 'g1', pgn, color, endTime: 100 })

describe('slipsInGame', () => {
  it('findet die eigene Abweichung in einer abgedeckten Stellung', () => {
    const s = slipsInGame(game('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O *'))
    const giuoco = s.find((x) => x.lineId === 'w-italian-giuoco')
    expect(giuoco).toMatchObject({ ply: 6, played: 'O-O', expected: 'c3' })
  })
  it('Abweichung des Gegners ist kein eigener Fehler', () => {
    expect(slipsInGame(game('1. e4 e5 2. Nf3 Nc6 3. Bc4 h6 *')).some((x) => x.lineId === 'w-italian-giuoco')).toBe(false)
  })
  it('andere Eröffnung ab Zug 1 zählt nicht', () => {
    expect(slipsInGame(game('1. b3 e5 2. Bb2 *'))).toEqual([])
  })
  it('Zug, den eine andere eigene Linie erlaubt, zählt nicht', () => {
    const s = slipsInGame(game('1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 *'))
    expect(s).toEqual([])
  })
})
