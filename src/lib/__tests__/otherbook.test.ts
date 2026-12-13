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
})
