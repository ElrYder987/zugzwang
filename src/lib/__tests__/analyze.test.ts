import { afterAll, describe, expect, it } from 'vitest'
import { analyzeGame, parseClock, phaseOf } from '../analyze'
import { createNodeEngine } from './nodeEngine'

const engine = createNodeEngine()
afterAll(() => engine.terminate())

// Schäfermatt: Schwarz übersieht mit 3...Nf6?? das Matt auf f7.
const PGN = `[Event "Test"]
[White "Gegner"]
[Black "ElrYder"]
[Result "1-0"]

1. e4 {[%clk 0:09:58]} 1... e5 {[%clk 0:09:57]} 2. Bc4 {[%clk 0:09:50]} 2... Nc6 {[%clk 0:09:40]} 3. Qh5 {[%clk 0:09:45]} 3... Nf6 {[%clk 0:09:30]} 4. Qxf7# {[%clk 0:09:44]} 1-0`

describe('analyzeGame mit Stockfish', () => {
  it('findet den Patzer, bewertet alle Züge und liefert den Balkenverlauf', async () => {
    const a = await analyzeGame({ id: 'g1', pgn: PGN, color: 'black' }, engine, { depth: 10, confirmDepth: 12 })
    expect(a.plies).toBe(7)
    expect(a.moves).toHaveLength(7)

    const nf6 = a.moves[5]
    expect(nf6.san).toBe('Nf6')
    expect(nf6.label).toBe('blunder')
    expect(nf6.clockSec).toBe(570)

    const mate = a.moves[6]
    expect(mate.label === 'best' || mate.label === 'great' || mate.label === 'brilliant').toBe(true)
    expect(mate.winWhite).toBe(100)

    expect(a.mistakes).toHaveLength(1)
    const m = a.mistakes[0]
    expect(m.kind).toBe('allowed_mate')
    expect(m.playedSan).toBe('Nf6')
    expect(['g6', 'Qe7', 'Qf6']).toContain(m.bestSan)
    expect(m.refutationUci).toBe('h5f7')
    expect(m.phase).toBe('opening')
    expect(a.counts.blunder).toBe(1)
    expect(a.accuracy).toBeLessThan(a.opponentAccuracy)
  })
})

describe('Hilfsfunktionen', () => {
  it('liest Uhrzeiten aus PGN-Kommentaren', () => {
    expect(parseClock('[%clk 0:01:05.5]')).toBe(65.5)
    expect(parseClock(undefined)).toBeNull()
  })
  it('erkennt Endspiele am Material', () => {
    expect(phaseOf('8/5k2/8/8/3K4/8/4R3/8 w - - 0 50', 80)).toBe('endgame')
    expect(phaseOf('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 30)).toBe('middlegame')
  })
})
