// Welche Fehlerkarten heute dran sind. Nach einem großen Import liegen schnell Hunderte neue Karten bereit;
// alle auf einmal zu zeigen erschlägt. Wie bei Anki kommen deshalb täglich nur wenige neue dazu,
// die teuersten Fehler zuerst. Wiederholungen bereits gelernter Karten sind immer dabei.
import type { TrainingCard } from './db'
import { today } from './progress'
import { isDue, reviveCard } from './srs'

export const NEW_PER_DAY = 12

export interface CardQueue {
  /** Heute zu übende Karten in Reihenfolge */
  due: TrainingCard[]
  /** Neue Karten, die auf spätere Tage warten */
  waiting: number
}

export function cardQueue(cards: TrainingCard[], now = new Date()): CardQueue {
  const active = cards.filter((c) => !c.dismissed)
  const reviews = active
    .filter((c) => c.reviews > 0 && isDue(reviveCard(c.card), now))
    .sort((a, b) => +new Date(a.card.due) - +new Date(b.card.due))
  const day = today(now)
  const introduced = active.filter((c) => c.introduced === day).length
  const fresh = active
    .filter((c) => c.reviews === 0)
    .sort((a, b) => b.lossPct - a.lossPct || b.ply - a.ply)
  const take = Math.max(0, NEW_PER_DAY - introduced)
  return { due: [...reviews, ...fresh.slice(0, take)], waiting: Math.max(0, fresh.length - take) }
}

export const PUNISH_PER_DAY = 5

/**
 * Extra-Satz „Gegnerfehler bestrafen“: Stellungen, in denen der Gegner etwas eingestellt hat und
 * du es nicht genommen hast. Bei 500 bis 700 ist das eine der häufigsten verschenkten Chancen.
 * Nimmt nur Karten, die nicht ohnehin heute in der normalen Reihe stehen: zuerst fällige
 * Wiederholungen dieser Art, dann neue, die teuersten zuerst.
 */
export function punishQueue(cards: TrainingCard[], now = new Date(), max = PUNISH_PER_DAY): TrainingCard[] {
  const inMain = new Set(cardQueue(cards, now).due.map((c) => c.id))
  const own = cards.filter((c) => c.kind === 'missed_punish' && !c.dismissed && !inMain.has(c.id))
  const reviews = own.filter((c) => c.reviews > 0 && isDue(reviveCard(c.card), now))
  const fresh = own.filter((c) => c.reviews === 0).sort((a, b) => b.lossPct - a.lossPct || b.ply - a.ply)
  return [...reviews, ...fresh].slice(0, max)
}

/** Anteil der Karten, die verpasste Gegnerfehler sind (0 bis 1). */
export function punishShare(cards: TrainingCard[]): number {
  const active = cards.filter((c) => !c.dismissed)
  return active.length ? active.filter((c) => c.kind === 'missed_punish').length / active.length : 0
}
