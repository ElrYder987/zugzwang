// Rätsel des Tages und Puzzle-Sprint: Auswahl aus den Motiv-Dateien.
import { getSetting, setSetting } from './db'
import { today } from './progress'
import { loadTheme, type Puzzle } from './puzzles'

/** Motive, aus denen das Rätsel des Tages und der Sprint ziehen. */
export const MIXED_THEMES = ['mateIn1', 'hangingPiece', 'fork', 'mateIn2', 'pin', 'skewer', 'discoveredAttack', 'backRankMate', 'attraction', 'deflection']

/** Einfacher, stabiler Hash: gleiches Datum, gleiches Rätsel. */
export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export async function loadMixed(): Promise<Puzzle[]> {
  const all = await Promise.all(MIXED_THEMES.map((t) => loadTheme(t).catch(() => [] as Puzzle[])))
  const seen = new Set<string>()
  const out: Puzzle[] = []
  for (const p of all.flat()) {
    if (seen.has(p.id)) continue
    seen.add(p.id)
    out.push(p)
  }
  return out.sort((a, b) => a.rating - b.rating || a.id.localeCompare(b.id))
}

/** Wählt das Rätsel eines Tages: mittelschwer (900 bis 1500), fest nach Datum. */
export function pickDaily(list: Puzzle[], day: string): Puzzle | null {
  const pool = list.filter((p) => p.rating >= 900 && p.rating <= 1500)
  const src = pool.length ? pool : list
  if (!src.length) return null
  return src[hashString(day) % src.length]
}

export interface DailyState { day: string; done: boolean; clean: boolean }

export async function getDailyState(): Promise<DailyState> {
  const raw = await getSetting('dailyPuzzle')
  const s: DailyState | null = raw ? JSON.parse(raw) : null
  return s && s.day === today() ? s : { day: today(), done: false, clean: false }
}

export async function setDailyDone(clean: boolean): Promise<void> {
  await setSetting('dailyPuzzle', JSON.stringify({ day: today(), done: true, clean }))
}

/** Nächstes Sprint-Puzzle: Schwierigkeit steigt mit jedem gelösten Puzzle. */
export function sprintTarget(solved: number): number {
  return 500 + solved * 55
}

export function pickSprint(list: Puzzle[], solved: number, used: Set<string>, random = Math.random): Puzzle | null {
  const target = sprintTarget(solved)
  const fresh = list.filter((p) => !used.has(p.id))
  for (const w of [60, 120, 250, 5000]) {
    const near = fresh.filter((p) => Math.abs(p.rating - target) <= w)
    if (near.length) return near[Math.floor(random() * near.length)]
  }
  return null
}
