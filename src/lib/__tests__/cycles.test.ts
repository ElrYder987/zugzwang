import { describe, expect, it } from 'vitest'
import { advice, buildSet, nextPuzzle, record, startCycle, summarize, type CycleSet } from '../cycles'
import type { Puzzle } from '../puzzles'

const THEMES = ['fork', 'pin', 'mateIn1', 'skewer']
const pool: Puzzle[] = Array.from({ length: 400 }, (_, i) => ({ id: `p${i}`, fen: '', moves: [], rating: 500 + i * 3, themes: [THEMES[i % 4]] }))

describe('cycles', () => {
  it('baut ein gemischtes Set unter der Wertung', () => {
    const s = buildSet(pool, 1000, 30, 'x')
    expect(s).toHaveLength(30)
    expect(new Set(s.map((p) => p.id)).size).toBe(30)
    expect(s.every((p) => p.rating >= 700 && p.rating <= 1100)).toBe(true)
    for (const t of THEMES) expect(s.filter((p) => p.themes[0] === t).length).toBeGreaterThanOrEqual(7)
    expect(buildSet(pool, 1000, 30, 'x').map((p) => p.id)).toEqual(s.map((p) => p.id))
  })
  it('fällt bei kleinem Pool auf die nächstliegenden zurück', () => {
    expect(buildSet(pool.slice(0, 20), 2000, 10, 'y')).toHaveLength(10)
  })
  it('führt Zyklen und Zusammenfassung', () => {
    let set: CycleSet = { id: 's', created: 'd', rating: 1000, puzzles: pool.slice(0, 3), cycles: [] }
    expect(nextPuzzle(set)).toBeNull()
    set = startCycle(set, 'd1')
    expect(nextPuzzle(set)?.id).toBe('p0')
    set = record(set, 'p0', true, 10_000, 'd1')
    set = record(set, 'p1', false, 999_999, 'd1')
    expect(set.cycles[0].finished).toBeUndefined()
    set = record(set, 'p2', true, 20_000, 'd1')
    expect(set.cycles[0].finished).toBe('d1')
    const s = summarize(set, 0)
    expect(s).toMatchObject({ done: 3, correct: 2, totalMs: 210_000 })
    expect(advice(set)).toMatch(/85 %/)
    expect(nextPuzzle(set)).toBeNull()
  })
})
