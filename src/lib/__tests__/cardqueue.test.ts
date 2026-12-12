import { describe, expect, it } from 'vitest'
import { cardQueue, NEW_PER_DAY, punishQueue, punishShare, PUNISH_PER_DAY } from '../cardqueue'
import type { TrainingCard } from '../db'
import { today } from '../progress'
import { newCard } from '../srs'

const mk = (i: number, extra: Partial<TrainingCard> = {}): TrainingCard => ({ id: `c${i}`, gameId: 'g', ply: i, moveNumber: i, color: 'w', fenBefore: '', playedSan: '', playedUci: '', bestUci: '', bestSan: '', pv: [], refutationUci: null, winBefore: 50, winAfter: 20, lossPct: i, severity: 'blunder', kind: 'hung_piece', phase: 'middlegame', clockSec: null, card: newCard(new Date(0)), reviews: 0, lapses: 0, ...extra } as TrainingCard)

describe('cardQueue', () => {
  it('begrenzt neue Karten pro Tag, teuerste zuerst', () => {
    const cards = Array.from({ length: 400 }, (_, i) => mk(i))
    const q = cardQueue(cards)
    expect(q.due).toHaveLength(NEW_PER_DAY)
    expect(q.due[0].lossPct).toBe(399)
    expect(q.waiting).toBe(400 - NEW_PER_DAY)
  })
  it('zählt heute eingeführte Karten an', () => {
    const cards = [...Array.from({ length: 10 }, (_, i) => mk(i, { reviews: 1, introduced: today(), card: { ...newCard(), due: new Date(Date.now() + 864e5) } })), ...Array.from({ length: 20 }, (_, i) => mk(100 + i))]
    expect(cardQueue(cards).due).toHaveLength(NEW_PER_DAY - 10)
  })
  it('Wiederholungen sind immer dabei', () => {
    const cards = [...Array.from({ length: 30 }, (_, i) => mk(i, { reviews: 2 })), mk(99, { dismissed: true })]
    expect(cardQueue(cards).due).toHaveLength(30)
  })
})

describe('punishQueue', () => {
  it('nimmt nur verpasste Gegnerfehler außerhalb der normalen Reihe', () => {
    const cards = [
      ...Array.from({ length: 20 }, (_, i) => mk(100 + i)),
      ...Array.from({ length: 8 }, (_, i) => mk(i, { kind: 'missed_punish' })),
    ]
    const main = new Set(cardQueue(cards).due.map((c) => c.id))
    const q = punishQueue(cards)
    expect(q).toHaveLength(PUNISH_PER_DAY)
    expect(q.every((c) => c.kind === 'missed_punish' && !main.has(c.id))).toBe(true)
    expect(q[0].lossPct).toBe(7)
  })
  it('Anteil', () => {
    expect(punishShare([mk(1, { kind: 'missed_punish' }), mk(2), mk(3), mk(4)])).toBe(0.25)
    expect(punishShare([])).toBe(0)
  })
})
