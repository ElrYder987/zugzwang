import { describe, expect, it } from 'vitest'
import { explainWrong, sanDe } from '../explain'

// Weiß: Dd1, Sc3; Schwarz: Ld4 deckt nichts... einfache Stellung: Weiß zieht Dxd5?? und Schwarz schlägt zurück
const FEN = '3qk3/8/8/3p4/8/2N5/8/3QK3 w - - 0 1'

describe('explainWrong', () => {
  it('erklärt einen verlorenen Schlagzug', () => {
    const e = explainWrong(FEN, 'd1d5', { score: { cp: 800 }, bestMove: 'd8d5', pv: ['d8d5'], depth: 12 }, 'c3d5')
    expect(e.text).toContain('Nach Dxd5 schlägt Schwarz mit Dxd5 deine Dame.')
    expect(e.text).toContain('Der geschlagene Bauer war gedeckt.')
    expect(e.text).toContain('Schlagzug')
    expect(e.reply).toBe('d8d5')
    expect(e.win).toBeLessThan(10)
  })
  it('meldet Matt', () => {
    const e = explainWrong(FEN, 'e1f2', { score: { mate: 2 }, bestMove: 'd8f6', pv: [], depth: 12 }, 'c3d5')
    expect(e.text).toMatch(/in 2 Zügen matt/)
  })
  it('lobt fast-richtige Züge', () => {
    const e = explainWrong(FEN, 'e1f2', { score: { cp: -600 }, bestMove: 'd8f6', pv: [], depth: 12 }, 'c3d5')
    expect(e.text).toMatch(/nicht schlecht/)
  })
})

describe('sanDe', () => {
  it('deutsche Figurenbuchstaben', () => {
    expect(sanDe('Nxe5+')).toBe('Sxe5+')
    expect(sanDe('Bb5')).toBe('Lb5')
    expect(sanDe('exd8=Q#')).toBe('exd8=D#')
    expect(sanDe('O-O')).toBe('O-O')
    expect(sanDe('bxc3')).toBe('bxc3')
  })
})
