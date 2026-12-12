import { describe, expect, it } from 'vitest'
import { levelOf, streak, today } from '../progress'

describe('streak', () => {
  const now = new Date(2026, 11, 12, 18)
  it('zählt aufeinanderfolgende Tage', () => {
    expect(streak({ '2026-12-12': 10, '2026-12-11': 5, '2026-12-10': 1, '2026-12-08': 3 }, now)).toBe(3)
  })
  it('bleibt bestehen, wenn heute noch nichts gemacht wurde', () => {
    expect(streak({ '2026-12-11': 5, '2026-12-10': 1 }, now)).toBe(2)
  })
  it('ist 0 ohne Training', () => expect(streak({}, now)).toBe(0))
  it('formatiert lokale Daten', () => expect(today(now)).toBe('2026-12-12'))
})

describe('levelOf', () => {
  it('startet bei Level 1', () => expect(levelOf(0)).toEqual({ level: 1, into: 0, needed: 100 }))
  it('steigt mit XP', () => expect(levelOf(250).level).toBe(3))
})
