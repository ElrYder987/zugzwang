// Wiederholungsplan für Trainingskarten mit FSRS (ts-fsrs).
import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs'

const scheduler = fsrs({ enable_fuzz: true, request_retention: 0.9 })

export type { Card }

export function newCard(now = new Date()): Card {
  return createEmptyCard(now)
}

export type Outcome = 'solved_first_try' | 'solved_after_retry' | 'failed'

export function gradeFor(outcome: Outcome): Grade {
  if (outcome === 'solved_first_try') return Rating.Good
  if (outcome === 'solved_after_retry') return Rating.Hard
  return Rating.Again
}

export function review(card: Card, outcome: Outcome, now = new Date()): Card {
  return scheduler.next(card, now, gradeFor(outcome)).card
}

/** Karten aus IndexedDB haben Datumswerte eventuell als Strings: zurückwandeln. */
export function reviveCard(card: Card): Card {
  return {
    ...card,
    due: new Date(card.due),
    last_review: card.last_review ? new Date(card.last_review) : undefined,
  }
}

export function isDue(card: Card, now = new Date()): boolean {
  return new Date(card.due).getTime() <= now.getTime()
}
