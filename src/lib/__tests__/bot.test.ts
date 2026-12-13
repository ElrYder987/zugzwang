import { describe, expect, it } from 'vitest'
import { BOTS, chooseCandidate, mirrorBot, overlookGifts, recommendedBot, updateElo } from '../bot'

describe('Bot-Leiter', () => {
  it('ist nach Stärke sortiert und hat alle Sprüche', () => {
    for (let i = 1; i < BOTS.length; i++) expect(BOTS[i].rating).toBeGreaterThan(BOTS[i - 1].rating)
    for (const b of BOTS) for (const list of Object.values(b.lines)) expect(list.length).toBeGreaterThan(0)
  })
  it('wählt bei Temperatur 0 immer den besten Zug', () => {
    const c = [{ move: 'a', cp: 50, capture: false, check: false }, { move: 'b', cp: -300, capture: false, check: false }]
    expect(chooseCandidate(c, { temp: 0, style: 'solide' })).toBe('a')
  })
  it('wählt bei hoher Temperatur auch schlechtere Züge, gierige Bots schlagen lieber', () => {
    const c = [{ move: 'a', cp: 20, capture: false, check: false }, { move: 'b', cp: 0, capture: true, check: false }]
    let b = 0
    for (let i = 0; i < 400; i++) if (chooseCandidate(c, { temp: 100, style: 'gierig' }, () => i / 400) === 'b') b++
    expect(b).toBeGreaterThan(200)
  })
  it('rechnet die eigene Elo', () => {
    expect(updateElo(600, 600, 1, 0)).toBe(620)
    expect(updateElo(600, 600, 0, 20)).toBe(588)
    expect(recommendedBot(600).rating).toBeGreaterThanOrEqual(650)
  })
})

describe('Spiegel-Bot', () => {
  const cands = [{ move: 'a', cp: 400, capture: true }, { move: 'b', cp: 50, capture: false }]
  it('übersieht ein Geschenk mit Wahrscheinlichkeit p', () => {
    expect(overlookGifts(cands, 0.5, () => 0.4).map((c) => c.move)).toEqual(['b'])
    expect(overlookGifts(cands, 0.5, () => 0.6).map((c) => c.move)).toEqual(['a', 'b'])
  })
  it('normaler Tausch ist kein Geschenk', () => {
    expect(overlookGifts([{ move: 'a', cp: 60, capture: true }, { move: 'b', cp: 40, capture: false }], 1, () => 0)).toHaveLength(2)
  })
  it('wird aus deinen Zahlen gebaut', () => {
    expect(mirrorBot({ games: 3, rating: 580, blundersPerGame: 3, punishMissShare: 0.25 })).toBeNull()
    const b = mirrorBot({ games: 12, rating: 579, blundersPerGame: 4.5, punishMissShare: 0.25 })!
    expect(b).toMatchObject({ id: 'mirror', rating: 580, blindToGifts: 0.5 })
    expect(b.shallow).toBeCloseTo(0.5625)
    expect(b.bio).toContain('4,5 grobe Fehler')
  })
})
