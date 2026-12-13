// Heute trainieren: eine geführte Einheit von etwa 20 Minuten aus höchstens fünf Schritten.
// Reihenfolge: fällige eigene Fehler, dann die schwächste Fähigkeit, dann die nächste Lernpfad-Station,
// dann Wiederholung (Eröffnungen) oder kurze Taktik. planSession ist rein und getestet, buildSession holt die Daten.
import type { View } from '../App'
import { cardQueue, punishQueue, punishShare } from './cardqueue'
import { db } from './db'
import { getOpeningCards, getSlips } from './openings'
import { getPathState, nextStep, nodeTitle } from './path'
import { getProgress, markPlanBlock, today } from './progress'
import { getPuzzleStats } from './puzzles'
import { computeSkills, weakest, type Skill } from './skills'
import { isDue, reviveCard } from './srs'

export type SessionArea = 'fehler' | 'taktik' | 'eroeffnung' | 'endspiel' | 'brettblick' | 'pfad' | 'spielen'

export interface SessionStep {
  /** Stabil pro Tag, damit "erledigt" über Neuladen hinweg bleibt */
  id: 'fehler' | 'bestrafen' | 'import' | 'schwaeche' | 'pfad' | 'wiederholung' | 'taktik'
  area: SessionArea
  title: string
  /** Ein Satz: warum genau das heute dran ist */
  reason: string
  minutes: number
  view: View
  done: boolean
}

export interface SessionInput {
  hasGames: boolean
  mistakesDue: number
  weakest: Pick<Skill, 'id' | 'name' | 'score' | 'train' | 'trainLabel'> | null
  path: { title: string; chapter: string } | null
  openingsDue: number
  /** Davon fällig, weil du in einer eigenen Partie von der Linie abgewichen bist */
  openingSlips?: number
  /** Verpasste Gegnerfehler außerhalb der heutigen Reihe und ihr Anteil an allen Karten */
  punish?: { available: number; share: number }
  doneIds: string[]
}

const MAX_STEPS = 5
const TARGET_MINUTES = 20

const AREA_OF_VIEW: Partial<Record<View['name'], SessionArea>> = {
  train: 'fehler', mine: 'fehler', puzzles: 'taktik', cycles: 'taktik', sprint: 'taktik', openings: 'eroeffnung',
  lessons: 'endspiel', vision: 'brettblick', path: 'pfad', play: 'spielen',
}

/** Für die schwächste Fähigkeit: was genau heute üben (Fehlerkarten kommen ohnehin zuerst). */
function weaknessStep(w: NonNullable<SessionInput['weakest']>): Omit<SessionStep, 'done'> {
  const why = `Deine schwächste Fähigkeit laut Statistik: ${w.name} (${w.score} von 100).`
  if (w.id === 'blunder')
    return { id: 'schwaeche', area: 'brettblick', title: 'Brettblick: Was hängt?', reason: `${why} Hier übst du, ungedeckte Figuren sofort zu sehen.`, minutes: 5, view: { name: 'vision' } }
  if (w.id === 'zeit')
    return { id: 'schwaeche', area: 'spielen', title: 'Bot-Partie mit Uhr', reason: `${why} Eine Partie mit 10 Minuten trainiert die Zeiteinteilung.`, minutes: 12, view: { name: 'play' } }
  return { id: 'schwaeche', area: AREA_OF_VIEW[w.train.name] ?? 'taktik', title: w.trainLabel, reason: why, minutes: 5, view: w.train }
}

const DONE_TITLE: Record<string, string> = {
  fehler: 'Eigene Fehler geübt',
  bestrafen: 'Gegnerfehler bestraft',
  wiederholung: 'Eröffnungslinien wiederholt',
}

export function planSession(input: SessionInput): SessionStep[] {
  const steps: Omit<SessionStep, 'done'>[] = []
  if (!input.hasGames) {
    steps.push({ id: 'import', area: 'fehler', title: 'Partien importieren', reason: 'Erst mit deinen chess.com-Partien finde ich deine typischen Fehler.', minutes: 2, view: { name: 'home' } })
  } else if (input.mistakesDue > 0 || input.doneIds.includes('fehler')) {
    const n = Math.max(1, Math.min(input.mistakesDue, 6))
    steps.push({ id: 'fehler', area: 'fehler', title: `${n} eigene Fehler`, reason: 'Stellungen aus deinen Partien, in denen es einen besseren Zug gab. Die teuersten zuerst.', minutes: n, view: { name: 'train' } })
  }
  // Ab etwa jedem fünften Fehler ein eigener Block: der Gegner hat etwas eingestellt, du hast es nicht genommen.
  if (input.hasGames && (input.doneIds.includes('bestrafen') || (input.punish && input.punish.available >= 3 && input.punish.share >= 0.2))) {
    const n = Math.max(3, input.punish?.available ?? 0)
    steps.push({ id: 'bestrafen', area: 'fehler', title: 'Gegnerfehler bestrafen', reason: `${Math.round((input.punish?.share ?? 0) * 100)} % deiner Fehler sind verpasste Chancen: Der Gegner hat etwas eingestellt, und du hast es nicht genommen. Hier suchst du den Zug, der das bestraft.`, minutes: n, view: { name: 'train', kind: 'missed_punish' } })
  }
  if (input.weakest && input.weakest.score !== null) steps.push(weaknessStep(input.weakest))
  if (input.path) steps.push({ id: 'pfad', area: 'pfad', title: input.path.title, reason: `Nächste Station im Lernpfad, Kapitel „${input.path.chapter}“.`, minutes: 6, view: { name: 'path' } })
  if (input.openingsDue > 0 || input.doneIds.includes('wiederholung')) {
    const n = Math.max(1, Math.min(input.openingsDue, 5))
    steps.push({ id: 'wiederholung', area: 'eroeffnung', title: `${n} Eröffnungslinie${n === 1 ? '' : 'n'} wiederholen`, reason: input.openingSlips ? `Heute fällig. Bei ${input.openingSlips === 1 ? 'einer davon' : `${input.openingSlips} davon`} bist du in einer eigenen Partie abgewichen.` : 'Heute fällig, damit die Züge im Gedächtnis bleiben.', minutes: Math.max(2, n), view: { name: 'openings' } })
  }
  const total = () => steps.reduce((s, x) => s + x.minutes, 0)
  if (total() < TARGET_MINUTES - 4 && !steps.some((s) => s.area === 'taktik'))
    steps.push({ id: 'taktik', area: 'taktik', title: 'Taktik-Puzzles', reason: 'Kurze Taktik hält die Mustererkennung wach.', minutes: Math.min(8, TARGET_MINUTES - total()), view: { name: 'puzzles' } })
  // Erledigte Schritte behalten einen festen Titel ohne Zahl: Die Zahl stammt aus der Planung und
  // würde sich sonst nach dem Üben ändern.
  return steps.slice(0, MAX_STEPS).map((s) => {
    const done = input.doneIds.includes(s.id)
    return { ...s, title: done ? (DONE_TITLE[s.id] ?? s.title) : s.title, done }
  })
}

export async function buildSession(now = new Date()): Promise<SessionStep[]> {
  const [games, cards, puzzles, progress, pathState, openingCards, slips] = await Promise.all([
    db.games.toArray(), db.cards.toArray(), getPuzzleStats(), getProgress(), getPathState(), getOpeningCards(), getSlips(),
  ])
  const next = nextStep(pathState, progress)
  return planSession({
    hasGames: games.length > 0,
    mistakesDue: cardQueue(cards, now).due.length,
    weakest: weakest(computeSkills(games, puzzles.rating, puzzles.played)),
    path: next ? { title: nodeTitle(next.node), chapter: next.chapter.title } : null,
    punish: { available: punishQueue(cards, now).length, share: punishShare(cards) },
    openingsDue: Object.values(openingCards).filter((c) => isDue(reviveCard(c), now)).length,
    openingSlips: Object.keys(slips).filter((id) => openingCards[id] && isDue(reviveCard(openingCards[id]), now) && slips[id].at * 1000 > +now - 14 * 864e5).length,
    doneIds: progress.plan[today(now)] ?? [],
  })
}

export async function markStepDone(id: SessionStep['id']): Promise<void> {
  await markPlanBlock(id)
}
