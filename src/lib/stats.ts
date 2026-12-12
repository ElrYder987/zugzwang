// Statistiken über die eigenen Partien: Ergebnisse, Eröffnungen, Phasen, Zeit und wie Partien enden.
import { phaseOf, type Phase } from './analyze'
import type { StoredGame } from './db'
import { incrementOf, timeSpent } from './insights'
import { openingName } from './openings'

export interface Tally { games: number; win: number; draw: number; loss: number }
const tally = (): Tally => ({ games: 0, win: 0, draw: 0, loss: 0 })
const add = (t: Tally, r: StoredGame['result']) => { t.games++; t[r]++ }
/** Punkte in Prozent (Sieg 1, Remis 0,5). */
export const scorePct = (t: Tally) => (t.games ? Math.round((100 * (t.win + t.draw / 2)) / t.games) : 0)

export interface PhaseStat { moves: number; avgLoss: number; blunders: number; mistakes: number; accuracy: number }
export type EndReason = 'matt' | 'aufgabe' | 'zeit' | 'remis' | 'sonstiges'

export interface GameStats {
  all: Tally
  byColor: Record<'white' | 'black', Tally>
  openings: { name: string; color: 'white' | 'black'; tally: Tally }[]
  phases: Record<Phase, PhaseStat> | null
  analyzed: number
  avgMoveSec: Record<Phase, number | null> | null
  fastBadMoves: number
  badMoves: number
  lossesBy: Record<EndReason, number>
  winsBy: Record<EndReason, number>
  ratings: { t: number; r: number }[]
  blundersRecent: number | null
  blundersBefore: number | null
}

/** Kurzer Eröffnungsname: die ersten Wörter, z. B. „Italian Game“ statt der ganzen Variante. */
export function shortOpening(pgn: string): string {
  const name = openingName(pgn)
  if (!name) return 'Unbekannt'
  const words = name.split(' ')
  const cut = words.findIndex((w) => /^(Variation|Line|Attack|Defense|Gambit|Opening|Game|System)$/i.test(w))
  return (cut >= 0 ? words.slice(0, cut + 1) : words.slice(0, 3)).join(' ')
}

export function endReason(pgn: string): EndReason {
  const t = /\[Termination "([^"]*)"\]/.exec(pgn)?.[1]?.toLowerCase() ?? ''
  if (t.includes('checkmate')) return 'matt'
  if (t.includes('resignation')) return 'aufgabe'
  if (t.includes('time')) return 'zeit'
  if (t.includes('drawn') || t.includes('draw') || t.includes('stalemate') || t.includes('repetition') || t.includes('agreement')) return 'remis'
  return 'sonstiges'
}

const BAD = new Set(['mistake', 'blunder', 'miss'])
const accFromLoss = (loss: number) => Math.max(0, Math.min(100, 103.17 * Math.exp(-0.04354 * loss) - 3.17))

export function computeStats(games: StoredGame[]): GameStats {
  const all = tally()
  const byColor = { white: tally(), black: tally() }
  const op = new Map<string, { name: string; color: 'white' | 'black'; tally: Tally }>()
  const reasons = (): Record<EndReason, number> => ({ matt: 0, aufgabe: 0, zeit: 0, remis: 0, sonstiges: 0 })
  const lossesBy = reasons()
  const winsBy = reasons()
  for (const g of games) {
    add(all, g.result)
    add(byColor[g.color], g.result)
    const name = shortOpening(g.pgn)
    const key = `${g.color}|${name}`
    const e = op.get(key) ?? { name, color: g.color, tally: tally() }
    add(e.tally, g.result)
    op.set(key, e)
    if (g.result === 'loss') lossesBy[endReason(g.pgn)]++
    if (g.result === 'win') winsBy[endReason(g.pgn)]++
  }
  const openings = [...op.values()].sort((a, b) => b.tally.games - a.tally.games)

  const analyzedGames = games.filter((g) => g.analysis)
  let phases: GameStats['phases'] = null
  let avgMoveSec: GameStats['avgMoveSec'] = null
  let fastBadMoves = 0
  let badMoves = 0
  if (analyzedGames.length) {
    const acc: Record<Phase, { n: number; loss: number; acc: number; b: number; m: number; sec: number; secN: number }> = {
      opening: { n: 0, loss: 0, acc: 0, b: 0, m: 0, sec: 0, secN: 0 },
      middlegame: { n: 0, loss: 0, acc: 0, b: 0, m: 0, sec: 0, secN: 0 },
      endgame: { n: 0, loss: 0, acc: 0, b: 0, m: 0, sec: 0, secN: 0 },
    }
    for (const g of analyzedGames) {
      const moves = g.analysis!.moves
      const base = Number(/^(\d+)/.exec(g.timeControl ?? '')?.[1] ?? NaN)
      const spent = timeSpent(moves, Number.isFinite(base) ? base : null, incrementOf(g.timeControl))
      for (const m of moves) {
        if (m.color !== g.color) continue
        const ph = phaseOf(m.fenBefore, m.ply)
        const a = acc[ph]
        a.n++
        a.loss += m.loss
        a.acc += accFromLoss(m.loss)
        if (m.label === 'blunder') a.b++
        if (m.label === 'mistake' || m.label === 'miss') a.m++
        const s = spent[m.ply]
        if (s !== null && s !== undefined) { a.sec += s; a.secN++ }
        if (BAD.has(m.label)) {
          badMoves++
          if (s !== null && s !== undefined && s < 5) fastBadMoves++
        }
      }
    }
    const per = (k: Phase): PhaseStat => {
      const a = acc[k]
      return { moves: a.n, avgLoss: a.n ? a.loss / a.n : 0, blunders: a.b, mistakes: a.m, accuracy: a.n ? a.acc / a.n : 0 }
    }
    phases = { opening: per('opening'), middlegame: per('middlegame'), endgame: per('endgame') }
    const sec = (k: Phase) => (acc[k].secN ? acc[k].sec / acc[k].secN : null)
    avgMoveSec = { opening: sec('opening'), middlegame: sec('middlegame'), endgame: sec('endgame') }
  }

  const sorted = [...games].sort((a, b) => a.endTime - b.endTime)
  const main = mostCommon(sorted.map((g) => g.timeClass))
  const ratings = sorted.filter((g) => g.timeClass === main && g.rating).map((g) => ({ t: g.endTime, r: g.rating }))

  const blundersPer = (list: StoredGame[]) => (list.length ? list.reduce((s, g) => s + (g.analysis!.counts.blunder ?? 0), 0) / list.length : null)
  const an = sorted.filter((g) => g.analysis)
  const recent = an.slice(-10)
  const before = an.slice(-20, -10)

  return {
    all, byColor, openings, phases, analyzed: analyzedGames.length, avgMoveSec, fastBadMoves, badMoves, lossesBy, winsBy, ratings,
    blundersRecent: blundersPer(recent), blundersBefore: before.length >= 5 ? blundersPer(before) : null,
  }
}

function mostCommon(list: string[]): string | undefined {
  const m = new Map<string, number>()
  for (const x of list) m.set(x, (m.get(x) ?? 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
}

/** Kurze, ehrliche Hinweise aus den Zahlen. */
export function statTips(s: GameStats): string[] {
  const tips: string[] = []
  if (s.phases) {
    const worst = (Object.entries(s.phases) as [Phase, PhaseStat][]).filter(([, p]) => p.moves >= 10).sort((a, b) => a[1].accuracy - b[1].accuracy)[0]
    if (worst) tips.push(`Deine schwächste Phase ist ${{ opening: 'die Eröffnung', middlegame: 'das Mittelspiel', endgame: 'das Endspiel' }[worst[0]]} (${Math.round(worst[1].accuracy)} % Genauigkeit).`)
  }
  if (s.badMoves >= 5 && s.fastBadMoves / s.badMoves >= 0.3) tips.push(`${Math.round((100 * s.fastBadMoves) / s.badMoves)} % deiner Fehler kamen in unter 5 Sekunden. Der Blunder-Check vor jedem Zug lohnt sich am meisten.`)
  const losses = s.all.loss
  if (losses >= 5 && s.lossesBy.zeit / losses >= 0.25) tips.push(`${s.lossesBy.zeit} von ${losses} Niederlagen kamen durch Zeitüberschreitung. Spiel die Eröffnung zügiger und rechne nur in kritischen Stellungen lange.`)
  if (losses >= 5 && s.lossesBy.matt / losses >= 0.3) tips.push(`${s.lossesBy.matt} Niederlagen endeten mit Matt. Frage vor jedem Zug: Was droht gegen meinen König?`)
  const weakOpening = s.openings.filter((o) => o.tally.games >= 4).sort((a, b) => scorePct(a.tally) - scorePct(b.tally))[0]
  if (weakOpening && scorePct(weakOpening.tally) < 40) tips.push(`Mit ${weakOpening.color === 'white' ? 'Weiß' : 'Schwarz'} in „${weakOpening.name}“ holst du nur ${scorePct(weakOpening.tally)} %. Schau dir die passende Linie unter Eröffnungen an.`)
  if (s.blundersRecent !== null && s.blundersBefore !== null) {
    const d = s.blundersBefore - s.blundersRecent
    if (d > 0.2) tips.push(`Fortschritt: In den letzten 10 Partien ${s.blundersRecent.toFixed(1).replace('.', ',')} Blunder pro Partie, davor ${s.blundersBefore.toFixed(1).replace('.', ',')}.`)
  }
  return tips
}
