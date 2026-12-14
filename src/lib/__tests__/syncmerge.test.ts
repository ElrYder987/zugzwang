import { describe, expect, it } from 'vitest'
import { mergeTable, pickCard, pickGame, pickSetting } from '../syncmerge'
import type { Setting, StoredGame, TrainingCard } from '../db'

const game = (id: string, extra: Partial<StoredGame> = {}) => ({ id, pgn: '', endTime: 1, ...extra }) as StoredGame
const card = (id: string, reviews: number, mt: number) => ({ id, reviews, mt }) as TrainingCard
const set = (key: string, value: unknown, mt: number): Setting => ({ key, value: typeof value === 'string' ? value : JSON.stringify(value), mt })

describe('Zusammenführen', () => {
  it('Partie: die analysierte gewinnt, egal wie alt', () => {
    const a = game('g', { mt: 5 })
    const b = game('g', { mt: 1, analysis: {} as never, analyzedAt: 1 })
    expect(pickGame(a, b)).toBe(b)
    expect(pickGame(b, a)).toBe(b)
  })
  it('Fehlerkarte: mehr Wiederholungen gewinnen, sonst die neuere', () => {
    expect(pickCard(card('c', 3, 1), card('c', 2, 9)).reviews).toBe(3)
    expect(pickCard(card('c', 2, 1), card('c', 2, 9)).mt).toBe(9)
  })
  it('XP und Lektionen beider Geräte bleiben erhalten', () => {
    const pc = set('progress', { xp: 150, lessonsDone: ['a'], days: { '2026-12-13': 100, '2026-12-14': 50 }, plan: {} }, 10)
    const phone = set('progress', { xp: 130, lessonsDone: ['b'], days: { '2026-12-13': 100, '2026-12-15': 30 }, plan: { '2026-12-15': ['x'] } }, 20)
    const m = JSON.parse(pickSetting(pc, phone).value)
    expect(m.lessonsDone.sort()).toEqual(['a', 'b'])
    expect(m.days).toEqual({ '2026-12-13': 100, '2026-12-14': 50, '2026-12-15': 30 })
    expect(m.xp).toBe(180)
    expect(m.plan['2026-12-15']).toEqual(['x'])
  })
  it('Lernpfad: bestanden schlägt späteren Fehlversuch', () => {
    const a = set('pathState', { n1: { at: '2026-12-13T10:00:00Z', passed: true } }, 1)
    const b = set('pathState', { n1: { at: '2026-12-14T10:00:00Z', passed: false }, n2: { at: '2026-12-14T10:00:00Z', passed: true } }, 2)
    const m = JSON.parse(pickSetting(a, b).value)
    expect(m.n1.passed).toBe(true)
    expect(m.n2.passed).toBe(true)
  })
  it('Eröffnungskarten: die zuletzt wiederholte gewinnt pro Linie', () => {
    const a = set('openingCards', { l1: { reps: 3, last_review: '2026-12-14T10:00:00Z' }, l2: { reps: 1, last_review: '2026-12-10T10:00:00Z' } }, 1)
    const b = set('openingCards', { l1: { reps: 2, last_review: '2026-12-12T10:00:00Z' }, l2: { reps: 2, last_review: '2026-12-13T10:00:00Z' } }, 2)
    const m = JSON.parse(pickSetting(a, b).value)
    expect(m.l1.reps).toBe(3)
    expect(m.l2.reps).toBe(2)
  })
  it('sonst gewinnt die neuere Einstellung', () => {
    expect(pickSetting(set('eloGoal', '700', 1), set('eloGoal', '800', 2)).value).toBe('800')
    expect(pickSetting(set('eloGoal', '700', 3), set('eloGoal', '800', 2)).value).toBe('700')
  })
  it('mergeTable liefert nur, was lokal geschrieben werden muss', () => {
    const local = [card('a', 2, 1), card('b', 1, 1)]
    const remote = [card('a', 1, 5), card('b', 3, 1), card('c', 0, 1)]
    const r = mergeTable(local, remote, (x) => x.id, pickCard)
    expect(r.toLocal.map((x) => x.id).sort()).toEqual(['b', 'c'])
    expect(r.remoteStale).toBe(true)
  })
})
