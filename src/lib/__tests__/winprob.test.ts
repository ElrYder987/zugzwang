import { describe, expect, it } from 'vitest'
import { classify, moveAccuracy, negate, winPercent } from '../winprob'

describe('winPercent', () => {
  it('ist 50 bei ausgeglichener Stellung', () => expect(winPercent({ cp: 0 })).toBeCloseTo(50))
  it('ist symmetrisch', () => expect(winPercent({ cp: 300 }) + winPercent({ cp: -300 })).toBeCloseTo(100))
  it('bewertet Checkmate als 100 oder 0', () => {
    expect(winPercent({ mate: 3 })).toBe(100)
    expect(winPercent({ mate: -2 })).toBe(0)
    expect(winPercent({ mate: 0 })).toBe(0)
  })
  it('dreht die Sicht', () => expect(negate({ cp: 120 })).toEqual({ cp: -120 }))
})

describe('classify', () => {
  it('nutzt die Lichess-Schwellen', () => {
    expect(classify(4)).toBeNull()
    expect(classify(7)).toBe('inaccuracy')
    expect(classify(12)).toBe('mistake')
    expect(classify(25)).toBe('blunder')
  })
})

describe('moveAccuracy', () => {
  it('ist 100 ohne Verlust und sinkt mit Verlust', () => {
    expect(moveAccuracy(0)).toBeCloseTo(100, 0)
    expect(moveAccuracy(30)).toBeLessThan(30)
  })
})
