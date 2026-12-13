import { describe, expect, it } from 'vitest'
import type { StoredGame } from '../db'
import { blundersByWeek, blunderTrendText, focusFollowUp, weekFocus, weekReview } from '../week'

const NOW = Date.parse('2026-12-12T20:00:00Z') / 1000
const g = (daysAgo: number, result: StoredGame['result'], rating: number, blunders: number): StoredGame => ({
  id: `g${daysAgo}${result}`, url: '', pgn: '', endTime: NOW - daysAgo * 86400, timeClass: 'rapid', timeControl: '600', color: 'white', opponent: 'x', opponentRating: 0, rating, result, rated: true,
  analysis: { accuracy: 70, counts: { blunder: blunders, mistake: 0, inaccuracy: 0 } } as never,
})

describe('Wochenrückblick', () => {
  it('vergleicht mit der Vorwoche', () => {
    const games = [g(10, 'loss', 560, 3), g(9, 'loss', 550, 3), g(3, 'win', 570, 1), g(2, 'draw', 575, 1), g(1, 'loss', 579, 2)]
    const r = weekReview(games, { '2026-12-10': 50, '2026-12-11': 20, '2026-12-01': 30 }, NOW)
    expect(r.now).toMatchObject({ games: 3, win: 1, draw: 1, loss: 1, ratingDelta: 9, trainingDays: 2, xp: 70 })
    expect(r.lines[0]).toBe('3 Partien: 1 gewonnen, 1 remis, 1 verloren.')
    expect(r.lines.join(' ')).toContain('Weniger grobe Fehler: 1,3 pro Partie statt 3,0')
    expect(r.lines.join(' ')).toContain('An 2 von 7 Tagen')
  })
  it('ohne Partien', () => {
    expect(weekReview([], {}, NOW).lines).toEqual(['Diese Woche keine neuen Partien.', 'Diese Woche noch nicht in der App trainiert.'])
  })
})

describe('Fokus der Woche', () => {
  const games = [g(3, 'loss', 570, 2), g(20, 'loss', 560, 2)]
  const id = games[0].id
  it('nimmt die häufigste konkrete Fehlerart', () => {
    const cards = [...Array(4).fill({ gameId: id, kind: 'other' }), ...Array(2).fill({ gameId: id, kind: 'missed_punish' }), { gameId: id, kind: 'hanging' }]
    const f = weekFocus(games, cards, NOW)
    expect(f?.kind).toBe('missed_punish')
    expect(f?.view).toEqual({ name: 'train', kind: 'missed_punish' })
  })
  it('ignoriert alte Partien und braucht 5 Fehler', () => {
    expect(weekFocus(games, Array(9).fill({ gameId: games[1].id, kind: 'hanging' }), NOW)).toBeNull()
    expect(weekFocus(games, Array(4).fill({ gameId: id, kind: 'hanging' }), NOW)).toBeNull()
  })
})

describe('Blunder-Kurve', () => {
  it('teilt in Kalenderwochen und vergleicht Hälften', () => {
    const now = new Date('2026-12-12T20:00:00')
    const games = [g(1, 'win', 570, 1), g(2, 'loss', 570, 3), g(20, 'loss', 560, 4), g(30, 'loss', 560, 4)]
    const w = blundersByWeek(games, 8, now)
    expect(w).toHaveLength(8)
    expect(w[7]).toMatchObject({ label: '7.12.', games: 2, perGame: 2 })
    expect(w.reduce((a, x) => a + x.games, 0)).toBe(4)
    expect(blunderTrendText(w)).toContain('Weniger grobe Fehler: 2,7 pro Partie in den letzten 4 Wochen, davor 4,0')
  })
  it('ohne Partien', () => { expect(blunderTrendText(blundersByWeek([], 8))).toBeNull() })
})

describe('Fokus nachverfolgen', () => {
  const mk = (daysAgo: number, i: number) => ({ ...g(daysAgo, 'loss', 560, 1), id: `f${daysAgo}-${i}` })
  // vor dem Fokus: 4 Partien vor 9 bis 12 Tagen, danach 3 Partien in den letzten Tagen
  const before = [mk(9, 0), mk(10, 1), mk(11, 2), mk(12, 3)]
  const after = [mk(1, 4), mk(2, 5), mk(3, 6)]
  const games = [...before, ...after]
  const cards = [
    ...before.flatMap((x) => [{ gameId: x.id, kind: 'missed_punish' as const }, { gameId: x.id, kind: 'missed_punish' as const }]),
    { gameId: after[0].id, kind: 'missed_punish' as const },
    { gameId: after[1].id, kind: 'hanging' as const },
  ]
  it('misst die Fehlerart der Vorwoche vorher und nachher', () => {
    const f = focusFollowUp(games, cards, NOW)!
    expect(f.kind).toBe('missed_punish')
    expect(f.before).toBe(2)
    expect(f.now).toBeCloseTo(1 / 3)
    expect(f.text).toBe('Letzter Fokus „Gegnerfehler nicht bestraft“: nur noch 0,3 pro Partie statt 2,0.')
  })
  it('braucht genug Partien auf beiden Seiten und ignoriert Bot-Partien', () => {
    expect(focusFollowUp(games.slice(0, 6), cards, NOW)).toBeNull()
    const bots = after.map((x) => ({ ...x, id: `local-${x.id}` }))
    expect(focusFollowUp([...before, ...bots], cards, NOW)).toBeNull()
  })
})
