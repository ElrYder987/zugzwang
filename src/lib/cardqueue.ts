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
