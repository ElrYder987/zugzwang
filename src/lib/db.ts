// Lokale Datenbank im Browser (IndexedDB über Dexie). Alles bleibt auf deinem Gerät.
import Dexie, { type EntityTable, type Table } from 'dexie'
import type { GameAnalysis, Mistake } from './analyze'
import type { ImportedGame } from './chesscom'
import type { Card } from './srs'

export interface StoredGame extends ImportedGame {
  analysis?: GameAnalysis
  analyzedAt?: number
  /** Zuletzt geändert (ms), für den Abgleich zwischen Geräten */
  mt?: number
}

export interface TrainingCard extends Mistake {
  card: Card
  reviews: number
  lapses: number
  lastOutcome?: string
  dismissed?: boolean
  /** Tag (JJJJ-MM-TT), an dem die Karte zum ersten Mal geübt wurde */
  introduced?: string
  /** Zuletzt geändert (ms), für den Abgleich zwischen Geräten */
  mt?: number
}

export interface Setting {
  key: string
  value: string
  /** Zuletzt geändert (ms), für den Abgleich zwischen Geräten */
  mt?: number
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

// Jede Änderung bekommt einen Zeitstempel `mt` und meldet sich beim Geräte-Abgleich (cloudsync.ts).
// Beim Einspielen eines Cloud-Stands bleibt dessen Zeitstempel erhalten (stampSuspended).
let stampSuspended = 0
const changeListeners = new Set<() => void>()

/** Meldet lokale Änderungen (für den Geräte-Abgleich). */
export function onLocalChange(fn: () => void): () => void {
  changeListeners.add(fn)
  return () => { changeListeners.delete(fn) }
}

function changed() {
  if (stampSuspended) return
  for (const fn of changeListeners) queueMicrotask(fn)
}

/** Schreibt Datensätze, ohne sie neu zu stempeln oder als lokale Änderung zu melden. */
export async function withoutStamp<T>(fn: () => Promise<T>): Promise<T> {
  stampSuspended++
  try { return await fn() } finally { stampSuspended-- }
}

for (const table of [db.games, db.cards, db.settings] as Table<{ mt?: number }, string>[]) {
  table.hook('creating', (_key, obj: { mt?: number }) => {
    if (stampSuspended) return
    obj.mt = Date.now()
    changed()
  })
  table.hook('updating', (mods) => {
    if (stampSuspended) return
    changed()
    return { ...mods, mt: Date.now() }
  })
}

export async function getSetting(key: string): Promise<string | undefined> {
  return (await db.settings.get(key))?.value
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db.settings.put({ key, value })
}
