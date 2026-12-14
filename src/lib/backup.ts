// Datensicherung: Alles liegt nur im Browser (IndexedDB). Leert jemand den Browser-Speicher oder wechselt das Gerät,
// wäre der Fortschritt weg. Deshalb lässt sich alles als eine JSON-Datei sichern und wieder einspielen.
import { db, type Setting, type StoredGame, type TrainingCard } from './db'
import { forgetApplied } from './cloudsync'

export interface Backup {
  app: 'zugzwang'
  format: 1
  at: string
  games: StoredGame[]
  cards: TrainingCard[]
  settings: Setting[]
}

export function makeBackup(games: StoredGame[], cards: TrainingCard[], settings: Setting[], now = new Date()): Backup {
  return { app: 'zugzwang', format: 1, at: now.toISOString(), games, cards, settings }
}

/** Prüft eine eingelesene Datei. Wirft einen verständlichen Fehler, wenn sie nicht passt. */
export function parseBackup(text: string): Backup {
  let data: unknown
  try { data = JSON.parse(text) } catch { throw new Error('Die Datei ist keine gültige Sicherung (kein JSON).') }
  const b = data as Partial<Backup>
  if (!b || b.app !== 'zugzwang') throw new Error('Die Datei ist keine Zugzwang-Sicherung.')
  if (b.format !== 1) throw new Error('Diese Sicherung stammt aus einer neueren Version der App.')
  if (!Array.isArray(b.games) || !Array.isArray(b.cards) || !Array.isArray(b.settings)) throw new Error('Die Sicherung ist unvollständig.')
  return b as Backup
}

export function backupSummary(b: Backup): string {
  const d = new Date(b.at)
  return `${b.games.length} Partien, ${b.cards.length} Fehlerkarten, Stand ${d.toLocaleDateString('de-DE')}`
}

export async function exportBackup(): Promise<Backup> {
  const [games, cards, settings] = await Promise.all([db.games.toArray(), db.cards.toArray(), db.settings.toArray()])
  return makeBackup(games, cards, settings)
}

/** Ersetzt alle Daten durch die Sicherung. */
export async function importBackup(b: Backup): Promise<void> {
  await db.transaction('rw', db.games, db.cards, db.settings, async () => {
    await Promise.all([db.games.clear(), db.cards.clear(), db.settings.clear()])
    await db.games.bulkPut(b.games)
    await db.cards.bulkPut(b.cards)
    await db.settings.bulkPut(b.settings)
  })
  // Beim nächsten Geräte-Abgleich alles aus der Cloud neu zusammenführen statt nur Geändertes.
  forgetApplied()
}
