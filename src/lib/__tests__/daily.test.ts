import { describe, expect, it } from 'vitest'
import { hashString, pickDaily, pickSprint, sprintTarget } from '../daily'
import type { Puzzle } from '../puzzles'

const P = (id: string, rating: number): Puzzle => ({ id, fen: '', moves: [], rating, themes: [] })
const list = Array.from({ length: 40 }, (_, i) => P(`p${i}`, 500 + i * 40))

describe('Rätsel des Tages', () => {
  it('ist für ein Datum stabil und mittelschwer', () => {
    const a = pickDaily(list, '2026-12-12')
    expect(a).toEqual(pickDaily(list, '2026-12-12'))
    expect(a!.rating).toBeGreaterThanOrEqual(900)
    expect(a!.rating).toBeLessThanOrEqual(1500)
  })
  it('wechselt meistens mit dem Datum', () => {
    const ids = new Set(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'].map((d) => pickDaily(list, d)!.id))
    expect(ids.size).toBeGreaterThan(1)
    expect(hashString('a')).not.toBe(hashString('b'))
  })
})

describe('Sprint', () => {
  it('wird schwerer und wiederholt nichts', () => {
    expect(sprintTarget(10)).toBeGreaterThan(sprintTarget(0))
    const used = new Set<string>()
    const first = pickSprint(list, 0, used, () => 0)!
    expect(Math.abs(first.rating - 500)).toBeLessThanOrEqual(60)
    used.add(first.id)
    expect(pickSprint(list, 0, used, () => 0)!.id).not.toBe(first.id)
  })
})
