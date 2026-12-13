// Der Coach im Blunder-Check wird leiser, wenn du deine Patzer selbst erkennst.
// Ziel aus dem Plan: Am Anfang warnt er bei jedem Patzer, später nur noch bei großen.
import { getSetting, setSetting } from './db'

export const LOUD = 20
export const QUIET = 35
const KEEP = 20

/** Schwelle in Prozentpunkten Gewinnchance: 8 der letzten 10 Warnungen selbst gelöst heißt leise. */
export function coachThreshold(history: boolean[]): number {
  const last = history.slice(-10)
  if (last.length < 10) return LOUD
  return last.filter(Boolean).length >= 8 ? QUIET : LOUD
}

export async function getCoachHistory(): Promise<boolean[]> {
  try { return JSON.parse((await getSetting('coachHistory')) ?? '[]') } catch { return [] }
}

export async function recordCoach(found: boolean): Promise<boolean[]> {
  const h = [...(await getCoachHistory()), found].slice(-KEEP)
  await setSetting('coachHistory', JSON.stringify(h))
  return h
}
