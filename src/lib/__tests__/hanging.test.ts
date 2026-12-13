import { describe, expect, it } from 'vitest'
import { hangingPieces, hangingReason } from '../hanging'

// Lektion „Der Blunder-Check“: ungedeckte, aber nicht angegriffene Figuren hängen nicht.
const QUIET = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/2N2Q2/PPPP1PPP/R1B1K1NR w KQkq - 4 4'
const KNIGHT = 'r1bqkb1r/pppp1ppp/5n2/4p3/2BnP3/2N2Q2/PPPP1PPP/R1B1K1NR w KQkq - 5 5'

describe('hängende Figuren', () => {
  it('ungedeckt allein reicht nicht', () => {
    expect(hangingPieces(QUIET, 'w')).toEqual([])
    expect(hangingReason(QUIET, 'a1', 'w')).toBe('Der Rook auf a1 wird von nichts angegriffen, hängt also nicht. Ungedeckt bleibt die Figur aber ein mögliches Ziel.')
  })
  it('billigerer Angreifer: hängt trotz Deckung', () => {
    expect(hangingPieces(KNIGHT, 'w')).toEqual(['f3'])
    expect(hangingReason(KNIGHT, 'f3', 'w')).toContain('vom Knight auf d4')
  })
  it('angegriffen und ungedeckt', () => {
    const fen = '4k3/8/8/8/8/2n5/8/R3K3 w - - 0 1' // Knight c3 ungedeckt, Rook a1 greift nicht an
    expect(hangingPieces('4k3/8/8/8/8/8/2n5/R3K3 w - - 0 1', 'b')).toEqual([])
    expect(hangingPieces('4k3/8/8/8/8/8/n7/R3K3 w - - 0 1', 'b')).toEqual(['a2'])
    expect(hangingReason('4k3/8/8/8/8/8/n7/R3K3 w - - 0 1', 'a2', 'b')).toContain('nicht gedeckt: Die Figur hängt')
    expect(hangingReason(fen, 'e1', 'w')).toContain('zählen in dieser Übung nicht')
  })
})
