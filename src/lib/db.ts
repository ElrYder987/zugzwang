// Lokale Datenbank im Browser (IndexedDB über Dexie). Alles bleibt auf deinem Gerät.
import Dexie, { type EntityTable } from 'dexie'
import type { GameAnalysis, Mistake } from './analyze'
import type { ImportedGame } from './chesscom'
import type { Card } from './srs'

export interface StoredGame extends ImportedGame {
  analysis?: GameAnalysis
  analyzedAt?: number
}

export interface TrainingCard extends Mistake {
  card: Card
  reviews: number
  lapses: number
  lastOutcome?: string
  dismissed?: boolean
  /** Tag (JJJJ-MM-TT), an dem die Karte zum ersten Mal geübt wurde */
  introduced?: string
}

export interface Setting {
  key: string
  value: string
}

export const db = new Dexie('zugzwang') as Dexie & {
  games: EntityTable<StoredGame, 'id'>
  cards: EntityTable<TrainingCard, 'id'>
  settings: EntityTable<Setting, 'key'>
}

db.version(1).stores({
  games: 'id, endTime, timeClass, analyzedAt',
  cards: 'id, gameId, kind, severity, phase',
  settings: 'key',
})

export async function getSetting(key: string): Promise<string | undefined> {
  return (await db.settings.get(key))?.value
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db.settings.put({ key, value })
}
