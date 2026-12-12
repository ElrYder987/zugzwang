import { describe, expect, it } from 'vitest'
import { formatSec, incrementOf, timeSpent } from '../insights'
import type { MoveReview } from '../analyze'

const mv = (clockSec: number | null) => ({ clockSec }) as MoveReview

describe('Zeit pro Zug', () => {
  it('liest das Inkrement', () => {
    expect(incrementOf('600+5')).toBe(5)
    expect(incrementOf('600')).toBe(0)
  })
  it('rechnet Bedenkzeit pro Seite', () => {
    expect(timeSpent([mv(598), mv(597), mv(590), mv(580)], 600, 0)).toEqual([2, 3, 8, 17])
    expect(timeSpent([mv(600), mv(null)], 600, 5)).toEqual([5, null])
  })
  it('formatiert deutsch', () => {
    expect(formatSec(4.5)).toBe('4,5 s')
    expect(formatSec(75)).toBe('1:15 min')
  })
})
