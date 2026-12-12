// Fortschritt: Erfahrungspunkte, Level, tägliche Serie und abgeschlossene Lektionen.
import { getSetting, setSetting } from './db'

export interface Progress {
  xp: number
  lessonsDone: string[]
  /** Datum (JJJJ-MM-TT) -> an diesem Tag gesammelte XP */
  days: Record<string, number>
  /** Tagesplan: Datum -> erledigte Blöcke */
  plan: Record<string, string[]>
}

const EMPTY: Progress = { xp: 0, lessonsDone: [], days: {}, plan: {} }

export function today(d = new Date()): string {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
}

export async function getProgress(): Promise<Progress> {
  const raw = await getSetting('progress')
  return raw ? { ...EMPTY, ...JSON.parse(raw) } : structuredClone(EMPTY)
}

async function save(p: Progress) {
  await setSetting('progress', JSON.stringify(p))
  window.dispatchEvent(new CustomEvent('zugzwang-progress', { detail: p }))
}

export async function addXp(amount: number): Promise<Progress> {
  const p = await getProgress()
  p.xp += amount
  const d = today()
  p.days[d] = (p.days[d] ?? 0) + amount
  await save(p)
  return p
}

export async function completeLesson(id: string, xp = 50): Promise<Progress> {
  const p = await getProgress()
  if (!p.lessonsDone.includes(id)) p.lessonsDone.push(id)
  await save(p)
  return addXp(xp)
}

export async function markPlanBlock(block: string): Promise<Progress> {
  const p = await getProgress()
  const d = today()
  const list = (p.plan[d] ??= [])
  if (!list.includes(block)) list.push(block)
  await save(p)
  return p
}

/** Anzahl aufeinanderfolgender Tage mit Training, bis heute (oder gestern, wenn heute noch nichts war). */
export function streak(days: Record<string, number>, now = new Date()): number {
  let count = 0
  const d = new Date(now)
  if (!days[today(d)]) d.setDate(d.getDate() - 1)
  while (days[today(d)]) {
    count++
    d.setDate(d.getDate() - 1)
  }
  return count
}

/** Level-Kurve: jedes Level braucht etwas mehr XP. */
export function levelOf(xp: number): { level: number; into: number; needed: number } {
  let level = 1
  let need = 100
  let rest = xp
  while (rest >= need) {
    rest -= need
    level++
    need = Math.round(need * 1.15)
  }
  return { level, into: rest, needed: need }
}
