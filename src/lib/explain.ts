// Erklärt, warum ein Zug im Puzzle nicht klappt: Stockfish sucht die beste Antwort des Gegners,
// daraus wird ein kurzer Satz wie "Nach Nxe5 schlägt Schwarz mit Qxd1 deine Dame."
import { Chess, type PieceSymbol } from 'chess.js'
import { playUci } from './analyze'
import type { Evaluation } from './uci'
import { winPercent } from './winprob'

const NAME_ACC: Record<PieceSymbol, string> = { p: 'deinen Pawn', n: 'deinen Knight', b: 'deinen Bishop', r: 'deinen Rook', q: 'deine Queen', k: 'deinen King' }
const NAME: Record<PieceSymbol, string> = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' }

/** SAN zur Anzeige: englische Figurenbuchstaben (K, Q, R, B, N) wie auf chess.com. */
export function sanShow(san: string): string {
  return san
}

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
  const my = sanShow(mine.san)
  const solSan = sol ? sanShow(sol.san) : null
  if (after.isStalemate()) return { text: `${my} ist Stalemate, damit verschenkst du den Sieg. ${solHint}`, reply: null, win: 50 }
  if (after.isCheckmate()) return { text: `${my} gibt sogar Checkmate. Die Aufgabe wollte trotzdem ${solSan ?? 'einen anderen Zug'}.`, reply: null, win: 100 }
  if (!evalAfter) return { text: `${my} ist nicht die Lösung. ${solHint}`, reply: null, win: 0 }

  const win = 100 - winPercent(evalAfter.score)
  const reply = evalAfter.bestMove
  const r = reply ? playUci(mine.after, reply) : null
  const rs = r ? sanShow(r.san) : null
  const parts: string[] = []
  const mated = 'mate' in evalAfter.score && evalAfter.score.mate > 0
  if (mated) {
    const n = (evalAfter.score as { mate: number }).mate
    parts.push(n === 1 && rs ? `Nach ${my} gibt ${them} mit ${rs} sofort Checkmate.` : `Nach ${my} gibt ${them} in ${n} Zügen Checkmate${rs ? `, los geht es mit ${rs}` : ''}.`)
  } else if (r?.captured) {
    parts.push(`Nach ${my} schlägt ${them} mit ${rs} ${NAME_ACC[r.captured]}.`)
  } else if (r && (r.san.includes('+'))) {
    parts.push(`Nach ${my} kommt ${rs} mit Check, und du verlierst die Initiative.`)
  } else if (r) {
    parts.push(`Nach ${my} antwortet ${them} mit ${rs}.`)
  }
  if (mated) { /* Checkmate sagt schon alles */ }
  else if (win >= 70) parts.push(`Dein Zug ist nicht schlecht (Gewinnchance ${Math.round(win)} %), aber es gibt etwas Stärkeres.`)
  else if (win >= 40) parts.push('Damit ist dein Vorteil weg, die Stellung ist wieder ausgeglichen.')
  else parts.push(`Danach stehst du schlechter (Gewinnchance ${Math.round(win)} %).`)
  if (mine.captured && r?.captured && r.to === mine.to) parts.push(`${mine.captured === 'q' ? 'Die geschlagene' : 'Der geschlagene'} ${NAME[mine.captured]} war gedeckt.`)
  parts.push(solHint)
  return { text: parts.filter(Boolean).join(' '), reply, win }
}

function solutionHint(capture: boolean, check: boolean): string {
  if (check) return 'Tipp: Die Lösung beginnt mit einem Check.'
  if (capture) return 'Tipp: Die Lösung beginnt mit einem Schlagzug.'
  return 'Tipp: Die Lösung ist ein ruhiger Zug ohne Schlag und ohne Check.'
}
