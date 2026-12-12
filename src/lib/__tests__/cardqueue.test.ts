import { describe, expect, it } from 'vitest'
import { cardQueue, NEW_PER_DAY } from '../cardqueue'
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
