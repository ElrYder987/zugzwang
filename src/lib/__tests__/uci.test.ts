import { describe, expect, it } from 'vitest'
import { parseInfo } from '../uci'

describe('parseInfo', () => {
  it('liest Centipawns und Variante', () => {
    const r = parseInfo('info depth 12 seldepth 18 multipv 1 score cp 34 nodes 100 pv e2e4 e7e5 g1f3')
    expect(r).toEqual({ score: { cp: 34 }, depth: 12, pv: ['e2e4', 'e7e5', 'g1f3'], multipv: 1 })
  })
  it('liest Checkmate und zweite Variante', () => {
    expect(parseInfo('info depth 5 multipv 2 score mate -3 pv a2a3')?.score).toEqual({ mate: -3 })
    expect(parseInfo('info depth 5 multipv 2 score mate -3 pv a2a3')?.multipv).toBe(2)
  })
  it('ignoriert Schranken und andere Zeilen', () => {
    expect(parseInfo('info depth 5 score cp 10 lowerbound pv e2e4')).toBeNull()
    expect(parseInfo('info string NNUE enabled')).toBeNull()
  })
})
