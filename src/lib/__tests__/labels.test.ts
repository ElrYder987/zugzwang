import { describe, expect, it } from 'vitest'
import { isSacrifice, labelMove, type LabelInput } from '../labels'

const base: LabelInput = { ply: 20, loss: 0, isBest: true, before: 50, after: 50, secondGap: 2, sacrifice: false, chanceAvailable: false }

describe('labelMove', () => {
  it('erkennt Fehlerstufen', () => {
    expect(labelMove({ ...base, isBest: false, loss: 25 })).toBe('blunder')
    expect(labelMove({ ...base, isBest: false, loss: 12 })).toBe('mistake')
    expect(labelMove({ ...base, isBest: false, loss: 7 })).toBe('inaccuracy')
  })
  it('meldet verpasste Chancen', () => {
    expect(labelMove({ ...base, isBest: false, loss: 15, chanceAvailable: true })).toBe('miss')
  })
  it('vergibt Bester Zug, Stark und Brillant', () => {
    expect(labelMove(base)).toBe('best')
    expect(labelMove({ ...base, secondGap: 25 })).toBe('great')
    expect(labelMove({ ...base, sacrifice: true, after: 70 })).toBe('brilliant')
  })
  it('nennt frühe solide Züge Eröffnung', () => {
    expect(labelMove({ ...base, ply: 3 })).toBe('book')
  })
  it('unterscheidet Ausgezeichnet und Gut', () => {
    expect(labelMove({ ...base, isBest: false, loss: 1.5 })).toBe('excellent')
    expect(labelMove({ ...base, isBest: false, loss: 3 })).toBe('good')
  })
})

describe('isSacrifice', () => {
  it('erkennt eine ungedeckte Figur, die geschlagen werden kann', () => {
    // Weißer Läufer auf h7 mit Schach, vom König schlagbar (klassisches Läuferopfer)
    expect(isSacrifice('rnbq1rk1/ppppnppB/4p3/8/1b1PP3/2N5/PPP2PPP/R1BQK1NR b KQ - 0 6', 'h7', 'p')).toBe(true)
  })
  it('zählt einen gleichwertigen Abtausch nicht als Sacrifice', () => {
    // Weiß schlägt Läufer mit Läufer, Rückschlag möglich
    expect(isSacrifice('rn1qkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RN1QKBNR b KQkq - 0 3', 'd4', undefined)).toBe(false)
  })
})
