import { describe, expect, it } from 'vitest'
import { explainWrong, sanShow } from '../explain'

// Weiß: Qd1, Nc3; Schwarz: Bd4 deckt nichts... einfache Stellung: Weiß zieht Qxd5?? und Schwarz schlägt zurück
const FEN = '3qk3/8/8/3p4/8/2N5/8/3QK3 w - - 0 1'

describe('explainWrong', () => {
  it('erklärt einen verlorenen Schlagzug', () => {
    const e = explainWrong(FEN, 'd1d5', { score: { cp: 800 }, bestMove: 'd8d5', pv: ['d8d5'], depth: 12 }, 'c3d5')
    expect(e.text).toContain('Nach Qxd5 schlägt Schwarz mit Qxd5 deine Queen.')
    expect(e.text).toContain('Der geschlagene Pawn war gedeckt.')
    expect(e.text).toContain('Schlagzug')
    expect(e.reply).toBe('d8d5')
    expect(e.win).toBeLessThan(10)
  })
  it('meldet Checkmate', () => {
    const e = explainWrong(FEN, 'e1f2', { score: { mate: 2 }, bestMove: 'd8f6', pv: [], depth: 12 }, 'c3d5')
    expect(e.text).toMatch(/in 2 Zügen Checkmate/)
  })
  it('lobt fast-richtige Züge', () => {
    const e = explainWrong(FEN, 'e1f2', { score: { cp: -600 }, bestMove: 'd8f6', pv: [], depth: 12 }, 'c3d5')
    expect(e.text).toMatch(/nicht schlecht/)
  })
})

describe('sanShow', () => {
  it('englische Figurenbuchstaben wie auf chess.com', () => {
    expect(sanShow('Nxe5+')).toBe('Nxe5+')
    expect(sanShow('Bb5')).toBe('Bb5')
    expect(sanShow('exd8=Q#')).toBe('exd8=Q#')
    expect(sanShow('O-O')).toBe('O-O')
    expect(sanShow('bxc3')).toBe('bxc3')
  })
})
