// Fähigkeits-Profil: Wo verlierst du Punkte? Acht Fähigkeiten auf einer Skala von 0 bis 100,
// berechnet aus deinen analysierten chess.com-Partien und deiner Taktik-Wertung.
// Dazu ein Elo-Ziel mit Hochrechnung aus deinem Verlauf.
import type { View } from '../App'
import type { StoredGame } from './db'
import { computeStats } from './stats'

export interface Skill {
  id: 'blunder' | 'taktik' | 'eroeffnung' | 'mittelspiel' | 'endspiel' | 'verwerten' | 'verteidigen' | 'zeit'
  name: string
  /** 0 bis 100, null wenn zu wenige Daten */
  score: number | null
  detail: string
  /** Wo man genau das übt */
  train: View
  trainLabel: string
}

const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)))
const pct = (x: number) => `${Math.round(x)} %`

/** Gewinnchance des Spielers nach jedem Zug (0 bis 100). */
function myWins(g: StoredGame): number[] {
  return (g.analysis?.moves ?? []).map((m) => (g.color === 'white' ? m.winWhite : 100 - m.winWhite))
}

export function computeSkills(games: StoredGame[], puzzleRating: number, puzzlesPlayed = 99): Skill[] {
  const analyzed = games.filter((g) => g.analysis && g.analysis.moves.length >= 10)
  const s = computeStats(games)
  const n = analyzed.length
  const enough = n >= 5

  const blunderPerGame = n ? analyzed.reduce((a, g) => a + (g.analysis!.counts.blunder ?? 0), 0) / n : 0
  // Vorteil verwerten: Partien, in denen du mal klar auf Gewinn standst (ab 85 %), und wie viele davon du gewonnen hast.
  const winning = analyzed.filter((g) => myWins(g).slice(10).some((w) => w >= 85))
  const converted = winning.filter((g) => g.result === 'win').length
  // Verteidigen: Partien, in denen du klar schlechter standst (unter 15 %), und wie viele du nicht verloren hast.
  const losing = analyzed.filter((g) => myWins(g).slice(10).some((w) => w <= 15))
  const saved = losing.filter((g) => g.result !== 'loss').length
  const timeLosses = s.lossesBy.zeit
  const ph = s.phases
  const phase = (k: 'opening' | 'middlegame' | 'endgame') => (ph && ph[k].moves >= 20 ? ph[k].accuracy : null)

  const fastShare = s.badMoves >= 5 ? s.fastBadMoves / s.badMoves : null
  const zeitScore = fastShare === null ? null : clamp(100 - fastShare * 100 - (s.all.loss ? (timeLosses / s.all.loss) * 50 : 0))

  return [
    {
      id: 'blunder', name: 'Blunder-Check',
      // 15 Punkte pro grobem Fehler: bei 1 pro Partie 85, bei 3 noch 55, erst ab knapp 7 null. So zeigt die Skala auch im Bereich 500 bis 800 Fortschritt.
      score: enough ? clamp(100 - blunderPerGame * 15) : null,
      detail: enough ? `${blunderPerGame.toFixed(1).replace('.', ',')} grobe Fehler pro Partie` : 'Braucht 5 analysierte Partien',
      train: { name: 'train' }, trainLabel: 'Fehler üben',
    },
    {
      id: 'taktik', name: 'Taktik sehen',
      score: puzzlesPlayed >= 10 ? clamp((puzzleRating - 400) / 16) : null,
      detail: puzzlesPlayed >= 10 ? `Taktik-Wertung ${Math.round(puzzleRating)}` : 'Löse 10 Taktikaufgaben in der App',
      train: { name: 'cycles' }, trainLabel: 'Taktik-Set',
    },
    {
      id: 'eroeffnung', name: 'Eröffnung',
      score: phase('opening') === null ? null : clamp(phase('opening')!),
      detail: phase('opening') === null ? 'Zu wenige Züge' : `${pct(phase('opening')!)} Genauigkeit`,
      train: { name: 'openings' }, trainLabel: 'Eröffnungen',
    },
    {
      id: 'mittelspiel', name: 'Mittelspiel',
      score: phase('middlegame') === null ? null : clamp(phase('middlegame')!),
      detail: phase('middlegame') === null ? 'Zu wenige Züge' : `${pct(phase('middlegame')!)} Genauigkeit`,
      train: { name: 'puzzles' }, trainLabel: 'Taktik',
    },
    {
      id: 'endspiel', name: 'Endspiel',
      score: phase('endgame') === null ? null : clamp(phase('endgame')!),
      detail: phase('endgame') === null ? 'Zu wenige Endspiele' : `${pct(phase('endgame')!)} Genauigkeit`,
      train: { name: 'lessons' }, trainLabel: 'Lektionen',
    },
    {
      id: 'verwerten', name: 'Vorteil verwerten',
      score: winning.length >= 3 ? clamp((100 * converted) / winning.length) : null,
      detail: winning.length >= 3 ? `${converted} von ${winning.length} Gewinnstellungen gewonnen` : 'Zu wenige Gewinnstellungen',
      train: { name: 'mine' }, trainLabel: 'Stellungen weiterspielen',
    },
    {
      id: 'verteidigen', name: 'Verteidigen',
      score: losing.length >= 3 ? clamp((100 * saved) / losing.length) : null,
      detail: losing.length >= 3 ? `${saved} von ${losing.length} schlechten Stellungen gerettet` : 'Zu wenige schlechte Stellungen',
      train: { name: 'mine' }, trainLabel: 'Stellungen weiterspielen',
    },
    {
      id: 'zeit', name: 'Zeiteinteilung',
      score: zeitScore,
      detail: fastShare === null ? 'Zu wenige Fehler mit Zeitangabe' : `${pct(fastShare * 100)} der Fehler in unter 5 Sekunden${timeLosses ? `, ${timeLosses} Niederlagen auf Zeit` : ''}`,
      train: { name: 'play' }, trainLabel: 'Bot mit Uhr',
    },
  ]
}

/** Schwächste Fähigkeit, aber nur, wenn genug Fähigkeiten bekannt sind und sie wirklich schwach ist (unter 70). */
export function weakest(skills: Skill[]): Skill | null {
  const known = skills.filter((k) => k.score !== null).sort((a, b) => a.score! - b.score!)
  return known.length >= 3 && known[0].score! < 70 ? known[0] : null
}

export interface GoalForecast {
  current: number
  goal: number
  /** Veränderung pro 30 Tage, aus den letzten 60 Tagen */
  perMonth: number | null
  /** Geschätzte Monate bis zum Ziel, null ohne Aufwärtstrend */
  months: number | null
}

/** Lineare Regression über die Wertungen der letzten 60 Tage. */
export function forecast(ratings: { t: number; r: number }[], goal: number, now = Date.now() / 1000): GoalForecast {
  const current = ratings.length ? ratings[ratings.length - 1].r : 0
  const recent = ratings.filter((p) => p.t >= now - 60 * 86400)
  let perMonth: number | null = null
  if (recent.length >= 8) {
    const mt = recent.reduce((a, p) => a + p.t, 0) / recent.length
    const mr = recent.reduce((a, p) => a + p.r, 0) / recent.length
    const cov = recent.reduce((a, p) => a + (p.t - mt) * (p.r - mr), 0)
    const vt = recent.reduce((a, p) => a + (p.t - mt) ** 2, 0)
    if (vt > 0) perMonth = (cov / vt) * 30 * 86400
  }
  const months = perMonth && perMonth > 1 && goal > current ? (goal - current) / perMonth : null
  return { current, goal, perMonth, months }
}

export function defaultGoal(current: number): number {
  return Math.ceil((current + 150) / 50) * 50
}
