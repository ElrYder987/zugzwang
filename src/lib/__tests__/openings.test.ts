import { afterAll, describe, expect, it } from 'vitest'
import { REPERTOIRE } from '../../openings/repertoire'
import { findDeviation, LINES, openingName, prepare } from '../openings'
import { winForMover, winPercent } from '../winprob'
import { createNodeEngine } from './nodeEngine'

const engine = createNodeEngine()
afterAll(() => engine.terminate())

describe('Repertoire', () => {
  it('hat eindeutige IDs und legale Züge', () => {
    expect(new Set(REPERTOIRE.map((l) => l.id)).size).toBe(REPERTOIRE.length)
    for (const l of REPERTOIRE) expect(() => prepare(l), l.id).not.toThrow()
  })
  it('Notizen gehören zu eigenen Zügen', () => {
    for (const l of LINES) {
      for (const k of Object.keys(l.notes).map(Number)) {
        expect(k < l.uci.length, `${l.id}: ${k}`).toBe(true)
      }
    }
  })
  it('enthält keine groben Fehler der eigenen Seite (Stockfish)', async () => {
    for (const l of LINES) {
      for (let i = 0; i < l.uci.length; i++) {
        const mine = (i % 2 === 0) === (l.color === 'white')
        if (!mine) continue
        const best = await engine.evaluate(l.fens[i], 12)
        const after = await engine.evaluate(l.fens[i + 1], 12)
        const loss = winPercent(best.score) - winForMover(after.score)
        expect(loss, `${l.id} Zug ${l.san[i]} verliert ${loss.toFixed(1)}`).toBeLessThan(10)
      }
    }
  }, 600_000)
})

describe('Abweichungen', () => {
  it('findet die eigene Abweichung', () => {
    const d = findDeviation('g', '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *', 'white')
    expect(d).toMatchObject({ ply: 4, who: 'you', played: 'Bb5', expected: ['Bc4'] })
  })
  it('findet unbekannte Gegnerzüge', () => {
    const d = findDeviation('g', '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 *', 'white')
    expect(d?.who).toBe('opponent')
    expect(d?.played).toBe('Nd4')
  })
  it('meldet nichts, wenn alles im Repertoire liegt', () => {
    expect(findDeviation('g', '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 *', 'white')).toBeNull()
  })
  it('liest den Eröffnungsnamen von chess.com', () => {
    expect(openingName('[ECOUrl "https://www.chess.com/openings/Italian-Game-Two-Knights-Defense-4.d3"]')).toBe('Italian Game Two Knights Defense')
  })
})
