// Erklärt, warum ein Zug im Puzzle nicht klappt: Stockfish sucht die beste Antwort des Gegners,
// daraus wird ein kurzer Satz wie "Nach Sxe5 schlägt Schwarz mit Dxd1 deine Dame."
import { Chess, type PieceSymbol } from 'chess.js'
import { playUci } from './analyze'
import type { Evaluation } from './uci'
import { winPercent } from './winprob'

const NAME_ACC: Record<PieceSymbol, string> = { p: 'deinen Bauern', n: 'deinen Springer', b: 'deinen Läufer', r: 'deinen Turm', q: 'deine Dame', k: 'deinen König' }
const NAME: Record<PieceSymbol, string> = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' }

export interface WrongExplanation {
  text: string
  /** Beste Antwort des Gegners als UCI, für einen Pfeil */
  reply: string | null
  /** Gewinnchance nach dem falschen Zug aus deiner Sicht (0 bis 100) */
  win: number
}

/**
 * Baut den Erklärungstext. evalAfter ist die Bewertung der Stellung nach deinem Zug (Sicht des Gegners, der dann am Zug ist).
 * expectedUci ist der Lösungszug.
 */
export function explainWrong(fenBefore: string, wrongUci: string, evalAfter: Evaluation | null, expectedUci: string, withHint = true): WrongExplanation {
  const mine = playUci(fenBefore, wrongUci)
  const sol = playUci(fenBefore, expectedUci)
  if (!mine) return { text: 'Dieser Zug ist hier nicht möglich.', reply: null, win: 0 }
  const after = new Chess(mine.after)
  const them = after.turn() === 'w' ? 'Weiß' : 'Schwarz'
  const solHint = sol && withHint ? solutionHint(!!sol.captured, sol.san.includes('+') || sol.san.includes('#')) : ''
  if (after.isStalemate()) return { text: `${mine.san} ist Patt, damit verschenkst du den Sieg. ${solHint}`, reply: null, win: 50 }
  if (after.isCheckmate()) return { text: `${mine.san} setzt sogar matt. Die Aufgabe wollte trotzdem ${sol?.san ?? 'einen anderen Zug'}.`, reply: null, win: 100 }
  if (!evalAfter) return { text: `${mine.san} ist nicht die Lösung. ${solHint}`, reply: null, win: 0 }

  const win = 100 - winPercent(evalAfter.score)
  const reply = evalAfter.bestMove
  const r = reply ? playUci(mine.after, reply) : null
  const parts: string[] = []
  if ('mate' in evalAfter.score && evalAfter.score.mate > 0) {
    const n = evalAfter.score.mate
    parts.push(`Nach ${mine.san} setzt ${them} ${n === 1 ? 'sofort matt' : `in ${n} Zügen matt`}${r ? `, los geht es mit ${r.san}` : ''}.`)
  } else if (r?.captured) {
    parts.push(`Nach ${mine.san} schlägt ${them} mit ${r.san} ${NAME_ACC[r.captured]}.`)
  } else if (r && (r.san.includes('+'))) {
    parts.push(`Nach ${mine.san} kommt ${r.san} mit Schach, und du verlierst die Initiative.`)
  } else if (r) {
    parts.push(`Nach ${mine.san} antwortet ${them} mit ${r.san}.`)
  }
  if (win >= 70) parts.push(`Dein Zug ist nicht schlecht (Gewinnchance ${Math.round(win)} %), aber es gibt etwas Stärkeres.`)
  else if (win >= 40) parts.push('Damit ist dein Vorteil weg, die Stellung ist wieder offen.')
  else parts.push(`Danach stehst du schlechter (Gewinnchance ${Math.round(win)} %).`)
  if (mine.captured && r?.captured && r.to === mine.to) parts.push(`Der geschlagene ${NAME[mine.captured]} war gedeckt.`)
  parts.push(solHint)
  return { text: parts.filter(Boolean).join(' '), reply, win }
}

function solutionHint(capture: boolean, check: boolean): string {
  if (check) return 'Tipp: Die Lösung beginnt mit einem Schach.'
  if (capture) return 'Tipp: Die Lösung beginnt mit einem Schlagzug.'
  return 'Tipp: Die Lösung ist ein ruhiger Zug, der etwas droht.'
}
