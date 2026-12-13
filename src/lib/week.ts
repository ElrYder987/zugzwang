// Wochenrückblick: Was hat sich in den letzten 7 Tagen getan, verglichen mit der Woche davor?
// Bewusst ohne Serien oder Druck: nur Zahlen, die zeigen, ob das Training wirkt.
import type { View } from '../App'
import type { MistakeKind } from './analyze'
import type { StoredGame, TrainingCard } from './db'

export interface WeekNumbers {
  games: number
  win: number
  draw: number
  loss: number
  /** Wertungsänderung in der Hauptzeitkontrolle */
  ratingDelta: number | null
  blundersPerGame: number | null
  accuracy: number | null
  trainingDays: number
  xp: number
}

export interface WeekReview {
  now: WeekNumbers
  before: WeekNumbers
  lines: string[]
}

const DAY = 86400

function numbers(games: StoredGame[], days: Record<string, number>, from: number, to: number): WeekNumbers {
  const list = games.filter((g) => g.endTime >= from && g.endTime < to).sort((a, b) => a.endTime - b.endTime)
  const an = list.filter((g) => g.analysis)
  const rated = list.filter((g) => g.rating && g.timeClass === mainClass(games))
  const dayKeys = Object.keys(days).filter((d) => {
    const t = Date.parse(`${d}T12:00:00`) / 1000
    return t >= from && t < to && days[d] > 0
  })
  return {
    games: list.length,
    win: list.filter((g) => g.result === 'win').length,
    draw: list.filter((g) => g.result === 'draw').length,
    loss: list.filter((g) => g.result === 'loss').length,
    ratingDelta: rated.length >= 2 ? rated[rated.length - 1].rating - rated[0].rating : null,
    blundersPerGame: an.length ? an.reduce((a, g) => a + (g.analysis!.counts.blunder ?? 0), 0) / an.length : null,
    accuracy: an.length ? an.reduce((a, g) => a + g.analysis!.accuracy, 0) / an.length : null,
    trainingDays: dayKeys.length,
    xp: dayKeys.reduce((a, d) => a + days[d], 0),
  }
}

function mainClass(games: StoredGame[]): string | undefined {
  const m = new Map<string, number>()
  for (const g of games) m.set(g.timeClass, (m.get(g.timeClass) ?? 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
}

const de = (x: number, d = 1) => x.toFixed(d).replace('.', ',')

export function weekReview(games: StoredGame[], days: Record<string, number>, nowSec = Date.now() / 1000): WeekReview {
  const now = numbers(games, days, nowSec - 7 * DAY, nowSec + 1)
  const before = numbers(games, days, nowSec - 14 * DAY, nowSec - 7 * DAY)
  const lines: string[] = []
  if (now.games) lines.push(`${now.games} ${now.games === 1 ? 'Partie' : 'Partien'}: ${now.win} gewonnen, ${now.draw} Draw, ${now.loss} verloren.`)
  else lines.push('Diese Woche keine neuen Partien.')
  if (now.ratingDelta !== null) lines.push(`Wertung ${now.ratingDelta >= 0 ? '+' : ''}${now.ratingDelta}.`)
  if (now.blundersPerGame !== null && before.blundersPerGame !== null) {
    const d = before.blundersPerGame - now.blundersPerGame
    lines.push(Math.abs(d) < 0.15
      ? `Grobe Fehler pro Partie unverändert bei ${de(now.blundersPerGame)}.`
      : d > 0
        ? `Weniger grobe Fehler: ${de(now.blundersPerGame)} pro Partie statt ${de(before.blundersPerGame)}. Das Training wirkt.`
        : `Mehr grobe Fehler: ${de(now.blundersPerGame)} pro Partie statt ${de(before.blundersPerGame)}. Nimm dir vor jedem Zug Zeit für den Blunder-Check.`)
  } else if (now.blundersPerGame !== null) lines.push(`${de(now.blundersPerGame)} grobe Fehler pro Partie.`)
  lines.push(now.trainingDays ? `An ${now.trainingDays} von 7 Tagen trainiert.` : 'Diese Woche noch nicht in der App trainiert.')
  return { now, before, lines }
}

export function weekRange(nowSec = Date.now() / 1000): string {
  const from = new Date((nowSec - 6 * DAY) * 1000)
  const to = new Date(nowSec * 1000)
  const f = (d: Date) => d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })
  return `${f(from)} bis ${f(to)}`
}


export interface WeekFocus {
  kind: MistakeKind
  /** Anteil dieser Fehlerart an den Fehlern der letzten 14 Tage (0 bis 1) */
  share: number
  text: string
  label: string
  view: View
}

const FOCUS: Record<MistakeKind, { text: string; label: string; view: View }> = {
  hanging: { text: 'Vor jedem Zug prüfen: Was kann der Gegner nach meinem Zug schlagen?', label: 'Brettblick üben', view: { name: 'vision' } },
  missed_punish: { text: 'Nach jedem Zug des Gegners fragen: Was hat er ungedeckt gelassen?', label: 'Gegnerfehler bestrafen', view: { name: 'train', kind: 'missed_punish' } },
  allowed_mate: { text: 'Vor jedem Zug prüfen: Hat der Gegner danach einen Check, der Checkmate ist?', label: 'Mate-Bilder üben', view: { name: 'lessons' } },
  missed_mate: { text: 'Bei jedem eigenen Zug zuerst alle Checks ansehen. Einer davon kann Checkmate sein.', label: 'Mate-Bilder üben', view: { name: 'lessons' } },
  other: { text: 'Vor jedem Zug drei Fragen: Check? Schlag? Drohung?', label: 'Fehler üben', view: { name: 'train' } },
}

/** Häufigste Fehlerart aus den Partien der letzten 14 Tage, als ein Satz für die nächste Woche. */
export function weekFocus(games: StoredGame[], cards: Pick<TrainingCard, 'gameId' | 'kind'>[], nowSec = Date.now() / 1000): WeekFocus | null {
  const recent = new Set(games.filter((g) => g.endTime >= nowSec - 14 * DAY && g.endTime <= nowSec).map((g) => g.id))
  const list = cards.filter((c) => recent.has(c.gameId))
  if (list.length < 5) return null
  const count = new Map<MistakeKind, number>()
  for (const c of list) count.set(c.kind, (count.get(c.kind) ?? 0) + 1)
  // „Stellungsfehler“ ist ein Sammelbecken: nur nehmen, wenn keine konkrete Art mindestens 20 % hat
  const ranked = [...count.entries()].sort((a, b) => b[1] - a[1])
  const concrete = ranked.find(([k, n]) => k !== 'other' && n / list.length >= 0.2)
  const [kind, n] = concrete ?? ranked[0]
  return { kind, share: n / list.length, ...FOCUS[kind] }
}

const KIND_SHORT: Record<MistakeKind, string> = {
  hanging: 'Material eingestellt',
  missed_punish: 'Gegnerfehler nicht bestraft',
  allowed_mate: 'Checkmate zugelassen',
  missed_mate: 'Checkmate verpasst',
  other: 'Stellungsfehler',
}

export interface FocusFollowUp {
  kind: MistakeKind
  before: number
  now: number
  text: string
}

/**
 * Hat der Fokus der letzten Woche gewirkt? Vergleicht, wie oft diese Fehlerart pro Partie vorkam:
 * in den 14 Tagen vor dem Fokus gegenüber den 7 Tagen danach. Nur chess.com-Partien, keine Bot-Partien.
 */
export function focusFollowUp(games: StoredGame[], cards: Pick<TrainingCard, 'gameId' | 'kind'>[], nowSec = Date.now() / 1000): FocusFollowUp | null {
  const real = games.filter((g) => !g.id.startsWith('local-') && g.analysis)
  const prev = weekFocus(real, cards, nowSec - 7 * DAY)
  if (!prev) return null
  const inRange = (from: number, to: number) => new Set(real.filter((g) => g.endTime >= from && g.endTime < to).map((g) => g.id))
  const after = inRange(nowSec - 7 * DAY, nowSec + 1)
  const beforeSet = inRange(nowSec - 21 * DAY, nowSec - 7 * DAY)
  if (after.size < 3 || beforeSet.size < 3) return null
  const rate = (ids: Set<string>) => cards.filter((c) => c.kind === prev.kind && ids.has(c.gameId)).length / ids.size
  const before = rate(beforeSet)
  const now = rate(after)
  const name = KIND_SHORT[prev.kind]
  const head = `Letzter Fokus „${name}“:`
  const text = now <= before - 0.2
    ? `${head} nur noch ${de(now)} pro Partie statt ${de(before)}.`
    : now >= before + 0.2
      ? `${head} ${de(now)} pro Partie statt ${de(before)}. Bleib dran.`
      : `${head} unverändert ${de(now)} pro Partie.`
  return { kind: prev.kind, before, now, text }
}

export interface WeekBlunders {
  /** Montag der Woche, z. B. „7.12.“ */
  label: string
  games: number
  /** Grobe Fehler pro analysierter Partie, null ohne analysierte Partie */
  perGame: number | null
}

/** Grobe Fehler pro Partie je Kalenderwoche (Montag bis Sonntag), älteste zuerst. */
export function blundersByWeek(games: StoredGame[], weeks = 8, now = new Date()): WeekBlunders[] {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  const out: WeekBlunders[] = []
  for (let k = weeks - 1; k >= 0; k--) {
    const from = new Date(monday); from.setDate(from.getDate() - 7 * k)
    const to = new Date(from); to.setDate(to.getDate() + 7)
    const list = games.filter((g) => g.analysis && g.endTime * 1000 >= +from && g.endTime * 1000 < +to)
    out.push({
      label: `${from.getDate()}.${from.getMonth() + 1}.`,
      games: list.length,
      perGame: list.length ? list.reduce((a, g) => a + (g.analysis!.counts.blunder ?? 0), 0) / list.length : null,
    })
  }
  return out
}

/** Ein Satz zum Trend: letzte vier Wochen gegen die vier davor. */
export function blunderTrendText(weeks: WeekBlunders[]): string | null {
  const avg = (ws: WeekBlunders[]) => {
    const g = ws.reduce((a, w) => a + w.games, 0)
    return g ? ws.reduce((a, w) => a + (w.perGame ?? 0) * w.games, 0) / g : null
  }
  const half = Math.floor(weeks.length / 2)
  const now = avg(weeks.slice(half)), before = avg(weeks.slice(0, half))
  if (now === null) return null
  if (before === null) return `Zuletzt ${de(now)} grobe Fehler pro Partie. Der Vergleich kommt, sobald ältere Partien da sind.`
  const d = before - now
  if (Math.abs(d) < 0.15) return `Unverändert bei ${de(now)} groben Fehlern pro Partie.`
  return d > 0
    ? `Weniger grobe Fehler: ${de(now)} pro Partie in den letzten ${weeks.length - half} Wochen, davor ${de(before)}.`
    : `Mehr grobe Fehler: ${de(now)} pro Partie in den letzten ${weeks.length - half} Wochen, davor ${de(before)}.`
}
