import { describe, expect, it } from 'vitest'
import { soundForFen } from '../sound'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
const AFTER_CAPTURE = 'rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2'
const BEFORE_CAPTURE = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'

describe('soundForFen', () => {
  it('kein Ton beim ersten Bild', () => expect(soundForFen(null, START)).toBeNull())
  it('Zug', () => expect(soundForFen(START, E4)).toBe('move'))
  it('Schlag', () => expect(soundForFen(BEFORE_CAPTURE, AFTER_CAPTURE)).toBe('capture'))
  it('kein Ton bei Sprüngen über viele Züge', () => expect(soundForFen(START, '8/8/8/4k3/8/8/8/4K3 w - - 0 1')).toBeNull())
})
