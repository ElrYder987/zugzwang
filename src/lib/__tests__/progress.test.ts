import { describe, expect, it } from 'vitest'
import { levelOf, today } from '../progress'

describe('levelOf', () => {
  it('startet bei Level 1', () => expect(levelOf(0)).toEqual({ level: 1, into: 0, needed: 100 }))
  it('steigt mit XP', () => expect(levelOf(250).level).toBe(3))
})

import { rankOf } from '../progress'
import { masteryOf } from '../puzzles'

describe('Ränge und Können', () => {
  it('benennt Ränge', () => {
    expect(rankOf(1)).toBe('Bauer I')
    expect(rankOf(5)).toBe('Springer II')
    expect(rankOf(19)).toBe('Großmeister')
  })
  it('Können braucht Lösungen und Tage', () => {
    expect(masteryOf(undefined)).toBe(0)
    expect(masteryOf({ solved: 2, days: ['a'] })).toBe(1)
    expect(masteryOf({ solved: 40, days: ['a'] })).toBe(1)
    expect(masteryOf({ solved: 40, days: ['a', 'b', 'c', 'd', 'e'] })).toBe(5)
  })
})

import { GM_LEVEL, xpForLevel } from '../progress'

describe('xpForLevel', () => {
  it('passt zu levelOf', () => {
    expect(xpForLevel(1)).toBe(0)
    expect(xpForLevel(2)).toBe(100)
    for (const l of [3, 7, 12, GM_LEVEL]) {
      expect(levelOf(xpForLevel(l)).level).toBe(l)
      expect(levelOf(xpForLevel(l) - 1).level).toBe(l - 1)
    }
  })
  it('Großmeister ab Level 19', () => expect(rankOf(GM_LEVEL)).toBe('Großmeister'))
})
