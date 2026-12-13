import { describe, expect, it } from 'vitest'
import { planSession, type SessionInput } from '../today'

const base: SessionInput = { hasGames: true, mistakesDue: 0, weakest: null, path: null, openingsDue: 0, doneIds: [] }

describe('planSession', () => {
  it('ohne Partien: zuerst importieren', () => {
    const s = planSession({ ...base, hasGames: false, mistakesDue: 9 })
    expect(s[0].id).toBe('import')
    expect(s.some((x) => x.id === 'fehler')).toBe(false)
  })
  it('Reihenfolge Fehler, Schwäche, Pfad, Wiederholung', () => {
    const s = planSession({
      ...base,
      mistakesDue: 12,
      weakest: { id: 'endspiel', name: 'Endspiel', score: 40, train: { name: 'lessons' }, trainLabel: 'Lektionen' },
      path: { title: 'Die Gabel', chapter: 'Sicher spielen' },
      openingsDue: 3,
    })
    expect(s.map((x) => x.id)).toEqual(['fehler', 'schwaeche', 'pfad', 'wiederholung'])
    expect(s[0].title).toBe('6 eigene Fehler')
    expect(s[1].area).toBe('endspiel')
    expect(s.length).toBeLessThanOrEqual(5)
    const total = s.reduce((a, x) => a + x.minutes, 0)
    expect(total).toBeGreaterThanOrEqual(15)
    expect(total).toBeLessThanOrEqual(25)
  })
  it('Patzer als Schwäche führt zum Brettblick statt doppelt zu den Fehlerkarten', () => {
    const s = planSession({ ...base, mistakesDue: 2, weakest: { id: 'blunder', name: 'Blunder-Check', score: 30, train: { name: 'train' }, trainLabel: 'Fehler üben' } })
    expect(s.find((x) => x.id === 'schwaeche')?.view).toEqual({ name: 'vision' })
  })
  it('füllt mit Taktik auf und markiert Erledigtes', () => {
    const s = planSession({ ...base, mistakesDue: 3, doneIds: ['fehler'] })
    expect(s.map((x) => x.id)).toEqual(['fehler', 'taktik'])
    expect(s[0].done).toBe(true)
    expect(s[1].done).toBe(false)
  })
  it('erledigte Schritte bleiben mit festem Titel stehen, auch wenn nichts mehr fällig ist', () => {
    const s = planSession({ ...base, mistakesDue: 0, openingsDue: 0, doneIds: ['fehler', 'wiederholung', 'bestrafen'], punish: { available: 0, share: 0.3 } })
    expect(s.filter((x) => x.done).map((x) => x.title)).toEqual(['Eigene Fehler geübt', 'Gegnerfehler bestraft', 'Eröffnungslinien wiederholt'])
    const before = planSession({ ...base, mistakesDue: 6, doneIds: ['fehler'] })
    const after = planSession({ ...base, mistakesDue: 2, doneIds: ['fehler'] })
    expect(before[0].title).toBe(after[0].title)
  })
})

describe('Gegnerfehler bestrafen', () => {
  it('eigener Schritt ab einem Fünftel verpasster Gegnerfehler', () => {
    const s = planSession({ ...base, mistakesDue: 6, punish: { available: 5, share: 0.25 } })
    const p = s.find((x) => x.id === 'bestrafen')
    expect(p?.view).toEqual({ name: 'train', kind: 'missed_punish' })
    expect(p?.reason).toContain('25 %')
    expect(s.findIndex((x) => x.id === 'bestrafen')).toBe(1)
  })
  it('kein Schritt bei kleinem Anteil oder zu wenigen Karten', () => {
    expect(planSession({ ...base, mistakesDue: 6, punish: { available: 5, share: 0.1 } }).some((x) => x.id === 'bestrafen')).toBe(false)
    expect(planSession({ ...base, mistakesDue: 6, punish: { available: 2, share: 0.5 } }).some((x) => x.id === 'bestrafen')).toBe(false)
  })
})

describe('Eröffnungs-Abweichungen', () => {
  it('nennt eigene Abweichungen im Grund', () => {
    const s = planSession({ ...base, openingsDue: 3, openingSlips: 1 })
    expect(s.find((x) => x.id === 'wiederholung')?.reason).toContain('Bei einer davon bist du in einer eigenen Partie abgewichen')
  })
})
