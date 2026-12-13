// Taktik-Puzzles aus der Lichess-Datenbank (CC0), vorgefiltert nach Motiv.
import { getSetting, setSetting } from './db'

export interface Puzzle {
  id: string
  fen: string
  /** UCI-Züge: der erste ist der Zug des Gegners, danach abwechselnd Lösung und Antwort */
  moves: string[]
  rating: number
  themes: string[]
}

export const THEME_NAMES: Record<string, string> = {
  mateIn1: 'Mate in 1',
  mateIn2: 'Mate in 2',
  backRankMate: 'Back Rank Mate',
  fork: 'Fork',
  pin: 'Pin',
  skewer: 'Skewer',
  discoveredAttack: 'Discovered Attack',
  hangingPiece: 'Hanging Piece',
  trappedPiece: 'Trapped Piece',
  deflection: 'Deflection',
  attraction: 'Attraction',
  doubleCheck: 'Double Check',
  sacrifice: 'Sacrifice',
  defensiveMove: 'Defensive Move',
  pawnEndgame: 'Pawn Endgame',
  rookEndgame: 'Rook Endgame',
  promotion: 'Promotion',
  opening: 'Eröffnung',
  middlegame: 'Mittelspiel',
  endgame: 'Endspiel',
  mateIn3: 'Mate in 3',
  smotheredMate: 'Smothered Mate',
  anastasiaMate: 'Anastasia’s Mate',
  arabianMate: 'Arabian Mate',
  bodenMate: 'Boden’s Mate',
  hookMate: 'Hook Mate',
  dovetailMate: 'Dovetail Mate',
  quietMove: 'Quiet Move',
  intermezzo: 'Intermezzo',
  xRayAttack: 'X-Ray Attack',
  clearance: 'Clearance',
  capturingDefender: 'Capturing Defender',
  zugzwang: 'Zugzwang',
  exposedKing: 'Exposed King',
  kingsideAttack: 'Kingside Attack',
  queenEndgame: 'Queen Endgame',
  knightEndgame: 'Knight Endgame',
  bishopEndgame: 'Bishop Endgame',
  advancedPawn: 'Advanced Pawn',
}

// Lichess sortiert die Motive alphabetisch („advantage crushing fork …“). Für „Motiv: …“ zählt das aussagekräftigste.
const SPECIFIC_FIRST = ['smotheredMate', 'anastasiaMate', 'arabianMate', 'bodenMate', 'hookMate', 'dovetailMate', 'backRankMate', 'doubleCheck', 'fork', 'pin', 'skewer', 'discoveredAttack', 'xRayAttack', 'hangingPiece', 'trappedPiece', 'deflection', 'attraction', 'capturingDefender', 'clearance', 'intermezzo', 'quietMove', 'sacrifice', 'defensiveMove', 'zugzwang', 'promotion', 'advancedPawn', 'exposedKing', 'kingsideAttack', 'mateIn1', 'mateIn2', 'mateIn3', 'pawnEndgame', 'rookEndgame', 'queenEndgame', 'knightEndgame', 'bishopEndgame', 'opening', 'middlegame', 'endgame']

/** Das aussagekräftigste Motiv eines Puzzles (Lichess-Schlüssel) oder null. */
export function mainTheme(p: Pick<Puzzle, 'themes'>): string | null {
  for (const t of SPECIFIC_FIRST) if (p.themes.includes(t)) return t
  return null
}

/** Anzeigename des Hauptmotivs, „Taktik“ wenn keins bekannt ist. */
export function mainThemeName(p: Pick<Puzzle, 'themes'>): string {
  const t = mainTheme(p)
  return t ? THEME_NAMES[t] : 'Taktik'
}

type Compact = [string, string, string, number, string]

const cache = new Map<string, Puzzle[]>()

export async function loadIndex(): Promise<Record<string, number>> {
  const res = await fetch(`${import.meta.env.BASE_URL}puzzles/index.json`)
  if (!res.ok) return {}
  return (await res.json()).themes
}

export async function loadTheme(theme: string): Promise<Puzzle[]> {
  const hit = cache.get(theme)
  if (hit) return hit
  const res = await fetch(`${import.meta.env.BASE_URL}puzzles/${theme}.json`)
  if (!res.ok) throw new Error('Puzzles konnten nicht geladen werden')
  const list = ((await res.json()) as Compact[]).map(([id, fen, moves, rating, themes]) => ({
    id, fen, moves: moves.split(' '), rating, themes: themes.split(' '),
  }))
  cache.set(theme, list)
  return list
}

/** Elo-Erwartung und Aktualisierung für das eigene Puzzle-Rating. */
export function expectedScore(user: number, puzzle: number): number {
  return 1 / (1 + 10 ** ((puzzle - user) / 400))
}

export function updateRating(user: number, puzzle: number, solved: boolean, played: number): number {
  const k = played < 20 ? 40 : 20
  return Math.round(user + k * ((solved ? 1 : 0) - expectedScore(user, puzzle)))
}

/** Wählt ein Puzzle nahe am eigenen Rating, das noch nicht kürzlich gespielt wurde. */
export function pickPuzzle(list: Puzzle[], rating: number, seen: Set<string>, random = Math.random): Puzzle | null {
  const fresh = list.filter((p) => !seen.has(p.id))
  const pool = fresh.length ? fresh : list
  if (!pool.length) return null
  for (const window of [100, 200, 400, 4000]) {
    const near = pool.filter((p) => Math.abs(p.rating - rating) <= window)
    if (near.length) return near[Math.floor(random() * near.length)]
  }
  return pool[0]
}

export interface PuzzleStats {
  rating: number
  played: number
  seen: string[]
  themes: Record<string, { tried: number; solved: number; days?: string[] }>
}

const DEFAULT_STATS: PuzzleStats = { rating: 900, played: 0, seen: [], themes: {} }

export async function getPuzzleStats(): Promise<PuzzleStats> {
  const raw = await getSetting('puzzleStats')
  return raw ? { ...DEFAULT_STATS, ...JSON.parse(raw) } : { ...DEFAULT_STATS }
}

export async function recordPuzzle(p: Puzzle, solved: boolean): Promise<PuzzleStats> {
  const s = await getPuzzleStats()
  s.rating = updateRating(s.rating, p.rating, solved, s.played)
  s.played++
  s.seen = [...s.seen.filter((id) => id !== p.id), p.id].slice(-800)
  for (const t of p.themes) {
    if (!THEME_NAMES[t]) continue
    const st = (s.themes[t] ??= { tried: 0, solved: 0 })
    st.tried++
    if (solved) {
      st.solved++
      const d = new Date().toISOString().slice(0, 10)
      st.days = [...new Set([...(st.days ?? []), d])].slice(-10)
    }
  }
  await setSetting('puzzleStats', JSON.stringify(s))
  return s
}

/** Welche Motive passen zu deinen häufigsten Fehlerarten aus den eigenen Partien? */
export const THEMES_FOR_KIND: Record<string, string[]> = {
  hanging: ['hangingPiece', 'fork', 'pin', 'skewer'],
  allowed_mate: ['mateIn1', 'mateIn2', 'backRankMate'],
  missed_mate: ['mateIn1', 'mateIn2', 'backRankMate'],
  missed_punish: ['hangingPiece', 'fork', 'trappedPiece'],
  other: ['middlegame', 'defensiveMove'],
}

const MASTERY_SOLVED = [2, 6, 12, 22, 35]

/** Können pro Motiv, 0–5. Jede Stufe braucht genug Lösungen und so viele verschiedene Tage. Geht nie verloren. */
export function masteryOf(st: { solved: number; days?: string[] } | undefined): number {
  if (!st) return 0
  const days = st.days?.length ?? (st.solved ? 1 : 0)
  let level = 0
  while (level < 5 && st.solved >= MASTERY_SOLVED[level] && days >= Math.min(level + 1, 5)) level++
  return level
}
