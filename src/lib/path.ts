// Roter Faden: ein Lernpfad in Kapiteln. Jedes Kapitel endet mit einem Test, der prüft, ob die Muster sitzen.
// Aufbau nach bewährten Lehrplänen (Stufenmethode, Studienpläne für 600 bis 1400): erst sicher spielen,
// dann Taktik-Grundmotive, Mattmuster und Grundendspiele, danach Strategie. Ältere Themen kommen in
// späteren Tests wieder vor (konzentrisches Lernen).
import { LESSONS } from '../lessons/content'
import { getSetting, setSetting } from './db'
import type { Progress } from './progress'

export type PathNode =
  | { id: string; kind: 'lesson'; lesson: string }
  | { id: string; kind: 'puzzles'; theme: string; count: number; pass: number; title: string }
  | { id: string; kind: 'drill'; drill: 'threat' | 'cct' | 'hanging' | 'knight' | 'coords' | 'memory' | 'blind' | 'calc'; title: string }
  | { id: string; kind: 'test'; themes: string[]; review: string[]; count: number; pass: number }

export interface Chapter {
  id: string
  title: string
  goal: string
  /** Elo-Bereich, für den das Kapitel gedacht ist */
  elo: string
  nodes: PathNode[]
}

export const PATH: Chapter[] = [
  {
    id: 'sicher',
    title: 'Sicher spielen',
    goal: 'Keine Figur mehr einstellen und kein schnelles Checkmate kassieren.',
    elo: 'bis 800',
    nodes: [
      { id: 'l-blunder', kind: 'lesson', lesson: 'blunder-check' },
      { id: 'd-threat-1', kind: 'drill', drill: 'threat', title: 'Was droht?' },
      { id: 'l-schaefer', kind: 'lesson', lesson: 'schaefermatt' },
      { id: 'l-prinzipien', kind: 'lesson', lesson: 'prinzipien' },
      { id: 'p-hanging', kind: 'puzzles', theme: 'hangingPiece', count: 8, pass: 6, title: 'Hanging Pieces schlagen' },
      { id: 'd-hanging', kind: 'drill', drill: 'hanging', title: 'Gefahren-Scan' },
      { id: 'l-matt1', kind: 'lesson', lesson: 'matt-in-1' },
      { id: 'l-dame', kind: 'lesson', lesson: 'dame-matt' },
      { id: 't-sicher', kind: 'test', themes: ['hangingPiece', 'mateIn1', 'trappedPiece'], review: [], count: 8, pass: 6 },
    ],
  },
  {
    id: 'taktik',
    title: 'Taktik-Grundmotive',
    goal: 'Fork, Pin, Skewer und Discovered Attack sicher erkennen.',
    elo: '800 bis 1000',
    nodes: [
      { id: 'l-gabel', kind: 'lesson', lesson: 'gabel' },
      { id: 'p-fork', kind: 'puzzles', theme: 'fork', count: 8, pass: 6, title: 'Forks' },
      { id: 'l-fesselung', kind: 'lesson', lesson: 'fesselung' },
      { id: 'p-pin', kind: 'puzzles', theme: 'pin', count: 6, pass: 4, title: 'Pins' },
      { id: 'p-skewer', kind: 'puzzles', theme: 'skewer', count: 6, pass: 4, title: 'Skewers' },
      { id: 'd-cct', kind: 'drill', drill: 'cct', title: 'Check & Schlag' },
      { id: 'l-abzug', kind: 'lesson', lesson: 'abzug' },
      { id: 'd-blind', kind: 'drill', drill: 'blind', title: 'Blindpartie' },
      { id: 'l-grundreihe', kind: 'lesson', lesson: 'grundreihe' },
      { id: 'l-turm', kind: 'lesson', lesson: 'turm-matt' },
      { id: 't-taktik', kind: 'test', themes: ['fork', 'pin', 'skewer', 'discoveredAttack', 'backRankMate'], review: ['hangingPiece', 'mateIn1'], count: 10, pass: 7 },
    ],
  },
  {
    id: 'muster',
    title: 'Mate-Muster und Grundendspiele',
    goal: 'Mates in zwei Zügen sehen und einfache Endspiele gewinnen.',
    elo: '1000 bis 1200',
    nodes: [
      { id: 'l-koenig-aktiv', kind: 'lesson', lesson: 'koenig-aktiv' },
      { id: 'l-quadrat', kind: 'lesson', lesson: 'quadrat' },
      { id: 'l-opposition', kind: 'lesson', lesson: 'opposition' },
      { id: 'l-freibauer', kind: 'lesson', lesson: 'freibauer' },
      { id: 'p-pawnend', kind: 'puzzles', theme: 'pawnEndgame', count: 5, pass: 3, title: 'Pawn Endgames' },
      { id: 'l-treppe', kind: 'lesson', lesson: 'treppenmatt' },
      { id: 'l-erstickt', kind: 'lesson', lesson: 'ersticktes-matt' },
      { id: 'l-arabisch', kind: 'lesson', lesson: 'mattmuster-turm-springer' },
      { id: 'p-mate2', kind: 'puzzles', theme: 'mateIn2', count: 6, pass: 4, title: 'Mate in 2' },
      { id: 'l-koenig', kind: 'lesson', lesson: 'koenigssicherheit' },
      { id: 'd-calc', kind: 'drill', drill: 'calc', title: 'Vorausrechnen' },
      { id: 'd-threat-2', kind: 'drill', drill: 'threat', title: 'Was droht? (Auffrischung)' },
      { id: 't-muster', kind: 'test', themes: ['mateIn2', 'smotheredMate', 'exposedKing', 'pawnEndgame', 'doubleCheck'], review: ['fork', 'pin', 'backRankMate'], count: 10, pass: 7 },
    ],
  },
  {
    id: 'stratege',
    title: 'Vom Taktiker zum Strategen',
    goal: 'Pläne finden, wenn keine Taktik da ist, und Rook Endgames halten.',
    elo: '1200 bis 1500',
    nodes: [
      { id: 'l-aktiv', kind: 'lesson', lesson: 'aktive-figuren' },
      { id: 'l-struktur', kind: 'lesson', lesson: 'bauernstruktur' },
      { id: 'l-zwischen', kind: 'lesson', lesson: 'zwischenzug' },
      { id: 'l-verteidiger', kind: 'lesson', lesson: 'verteidiger-schlagen' },
      { id: 'p-attraction', kind: 'puzzles', theme: 'attraction', count: 6, pass: 4, title: 'Attraction' },
      { id: 'l-lucena', kind: 'lesson', lesson: 'lucena' },
      { id: 'l-philidor', kind: 'lesson', lesson: 'philidor' },
      { id: 'p-rookend', kind: 'puzzles', theme: 'rookEndgame', count: 5, pass: 3, title: 'Rook Endgames' },
      { id: 't-stratege', kind: 'test', themes: ['intermezzo', 'capturingDefender', 'deflection', 'attraction', 'rookEndgame', 'quietMove'], review: ['mateIn2', 'discoveredAttack', 'skewer'], count: 12, pass: 8 },
    ],
  },
]

export interface NodeResult { at: string; score?: number; total?: number; passed: boolean }
export type PathState = Record<string, NodeResult>

export async function getPathState(): Promise<PathState> {
  const raw = await getSetting('pathState')
  return raw ? JSON.parse(raw) : {}
}

export async function recordNode(id: string, r: Omit<NodeResult, 'at'>): Promise<PathState> {
  const s = await getPathState()
  const prev = s[id]
  // Ein bestandenes Ergebnis wird nicht durch einen späteren Fehlversuch überschrieben.
  if (!prev || !prev.passed || r.passed) s[id] = { ...r, at: new Date().toISOString() }
  await setSetting('pathState', JSON.stringify(s))
  return s
}

export function nodeDone(node: PathNode, state: PathState, progress: Pick<Progress, 'lessonsDone'>): boolean {
  if (node.kind === 'lesson') return progress.lessonsDone.includes(node.lesson) || !!state[node.id]?.passed
  return !!state[node.id]?.passed
}

/** Ein Kapitel gilt als abgeschlossen, sobald sein Test bestanden ist (auch direkt als Einstufung). */
export function chapterDone(ch: Chapter, state: PathState): boolean {
  const test = ch.nodes.find((n) => n.kind === 'test')
  return !!test && !!state[test.id]?.passed
}

export function chapterUnlocked(index: number, state: PathState): boolean {
  return index === 0 || chapterDone(PATH[index - 1], state)
}

export function nodeTitle(node: PathNode): string {
  if (node.kind === 'lesson') return LESSONS.find((l) => l.id === node.lesson)?.title ?? node.lesson
  if (node.kind === 'test') return 'Kapiteltest'
  return node.title
}

/** Der nächste sinnvolle Schritt: erster offener Knoten im ersten nicht abgeschlossenen Kapitel. */
export function nextStep(state: PathState, progress: Pick<Progress, 'lessonsDone'>): { chapter: Chapter; node: PathNode; index: number } | null {
  for (let i = 0; i < PATH.length; i++) {
    const ch = PATH[i]
    if (chapterDone(ch, state)) continue
    const node = ch.nodes.find((n) => !nodeDone(n, state, progress)) ?? ch.nodes[ch.nodes.length - 1]
    return { chapter: ch, node, index: i }
  }
  return null
}

export function chapterProgress(ch: Chapter, state: PathState, progress: Pick<Progress, 'lessonsDone'>): number {
  if (chapterDone(ch, state)) return 1
  return ch.nodes.filter((n) => nodeDone(n, state, progress)).length / ch.nodes.length
}
