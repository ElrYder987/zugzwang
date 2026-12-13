import { playSound } from './sound'
// Fortschritt: Erfahrungspunkte, Level und abgeschlossene Lektionen.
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

/** Zuletzt bekannte XP, damit beim Speichern der passende Klang spielt. */
let lastXp: number | null = null

export async function getProgress(): Promise<Progress> {
  const raw = await getSetting('progress')
  const p: Progress = raw ? { ...EMPTY, ...JSON.parse(raw) } : structuredClone(EMPTY)
  lastXp ??= p.xp
  return p
}

async function save(p: Progress) {
  await setSetting('progress', JSON.stringify(p))
  if (typeof window !== 'undefined' && lastXp !== null && p.xp > lastXp) playSound(levelOf(p.xp).level > levelOf(lastXp).level ? 'levelup' : 'good')
  lastXp = p.xp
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

/** Gesamt-XP, ab denen ein Level erreicht ist (Level 1 = 0 XP). */
export function xpForLevel(level: number): number {
  let total = 0
  let need = 100
  for (let l = 1; l < level; l++) {
    total += need
    need = Math.round(need * 1.15)
  }
  return total
}

export const RANKS = ['Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King']
/** Level, ab dem man Großmeister ist. */
export const GM_LEVEL = RANKS.length * 3 + 1
const ROMAN = ['I', 'II', 'III']

/** Rang zum Level: Bauer I–III, Springer I–III … König III, danach Großmeister. */
export function rankOf(level: number): string {
  const i = level - 1
  if (i >= RANKS.length * 3) return 'Großmeister'
  return `${RANKS[Math.floor(i / 3)]} ${ROMAN[i % 3]}`
}

/** Richtige Antwort ohne XP-Gutschrift: kurzer Erfolgston (XP spielt den Ton selbst). */
export function signalRight() {
  if (typeof window !== 'undefined') playSound('good')
}

/** Falscher Zug: das Brett wackelt kurz (siehe Board). */
export function signalWrong() {
  if (typeof window !== 'undefined') playSound('bad')
  window.dispatchEvent(new Event('zugzwang-wrong'))
}
