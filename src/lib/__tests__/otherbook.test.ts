import { describe, expect, it } from 'vitest'
import { LINES, otherBookLine } from '../openings'

describe('otherBookLine', () => {
  it('erkennt einen Zug aus einer anderen Repertoire-Linie', () => {
    const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    const white = LINES.filter((l) => l.color === 'white')
    const a = white[0]
    const b = white.find((l) => l.uci[0] !== a.uci[0])
    if (!b) return
    expect(otherBookLine(start, b.uci[0], a.id)).not.toBeNull()
    expect(otherBookLine(start, 'a2a3', a.id)).toBeNull()
  })
  it('nennt keine Linie der anderen Farbe', () => {
    const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    const black = LINES.filter((l) => l.color === 'black' && l.uci[0] === 'g1f3')
    const white = LINES.find((l) => l.color === 'white' && l.uci[0] === 'e2e4')
    if (!black.length || !white) return
    const hit = otherBookLine(start, 'g1f3', white.id)
    expect(black.map((l) => l.name)).not.toContain(hit)
  })
})
