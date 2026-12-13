// Analysiert eine Partie mit Stockfish: Bewertung jedes Zuges, Gewinnchancen-Verlauf
// und Trainingskarten aus den Fehlern des Spielers.
import { Chess, type Move } from 'chess.js'
import { isSacrifice, labelMove, type MoveLabel } from './labels'
import type { ChessEngine, Evaluation } from './uci'
import { classify, moveAccuracy, negate, winForMover, winPercent, type Score, type Severity } from './winprob'

export type MistakeKind =
  | 'hanging' // Material eingestellt: der Gegner kann direkt etwas schlagen
  | 'allowed_mate' // ein Checkmate zugelassen
  | 'missed_mate' // ein eigenes Checkmate verpasst
  | 'missed_punish' // einen Fehler des Gegners nicht bestraft
  | 'other' // sonstiger Stellungsfehler

export type Phase = 'opening' | 'middlegame' | 'endgame'
export type Color = 'white' | 'black'

export interface MoveReview {
  ply: number
  color: Color
  san: string
  uci: string
  from: string
  to: string
  fenBefore: string
  fenAfter: string
  /** Bewertung nach dem Zug aus Sicht von Weiß (für den Balken) */
  evalWhite: Score
  /** Gewinnwahrscheinlichkeit von Weiß nach dem Zug, 0 bis 100 */
  winWhite: number
  loss: number
  label: MoveLabel
  bestUci: string | null
  bestSan: string | null
  clockSec: number | null
}

export interface Mistake {
  id: string
  gameId: string
  ply: number
  moveNumber: number
  color: Color
  fenBefore: string
  playedSan: string
  playedUci: string
  bestUci: string
  bestSan: string
  pv: string[]
  refutationUci: string | null
  winBefore: number
  winAfter: number
  lossPct: number
  severity: Severity
  kind: MistakeKind
  phase: Phase
  clockSec: number | null
}

export interface GameAnalysis {
  gameId: string
  /** Genauigkeit des Spielers */
  accuracy: number
  /** Genauigkeit des Gegners */
  opponentAccuracy: number
  counts: Record<Severity, number>
  labelCounts: { white: Partial<Record<MoveLabel, number>>; black: Partial<Record<MoveLabel, number>> }
  startEvalWhite: Score
  moves: MoveReview[]
  mistakes: Mistake[]
  plies: number
  /** 2 = chess.com-Schwellen */
  labelsVersion?: number
}

export interface AnalyzeOptions {
  depth?: number
  confirmDepth?: number
  minSeverity?: Severity
  onProgress?: (done: number, total: number) => void
}

const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const SEVERITY_RANK: Record<Severity, number> = { inaccuracy: 1, mistake: 2, blunder: 3 }

export function uciOf(move: Pick<Move, 'from' | 'to' | 'promotion'>): string {
  return `${move.from}${move.to}${move.promotion ?? ''}`
}

export function playUci(fen: string, uci: string): Move | null {
  try {
    const c = new Chess(fen)
    return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined })
  } catch {
    return null
  }
}

export function uciToSan(fen: string, uci: string): string | null {
  return playUci(fen, uci)?.san ?? null
}

export function phaseOf(fen: string, ply: number): Phase {
  if (ply < 20) return 'opening'
  let material = 0
  for (const ch of fen.split(' ')[0]) {
    const p = ch.toLowerCase()
    if (p !== 'p' && p !== 'k' && PIECE_VALUE[p] !== undefined) material += PIECE_VALUE[p]
  }
  return material <= 26 ? 'endgame' : 'middlegame'
}

/** Liest "[%clk 0:09:52.1]" aus einem Kommentar und gibt Sekunden zurück. */
export function parseClock(comment: string | undefined): number | null {
  if (!comment) return null
  const m = /\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/.exec(comment)
  if (!m) return null
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])
}

async function evaluatePosition(fen: string, engine: ChessEngine, depth: number, multiPv = 1): Promise<Evaluation> {
  const c = new Chess(fen)
  if (c.isCheckmate()) return { score: { mate: 0 }, bestMove: null, pv: [], depth: 0 }
  if (c.isDraw() || c.isStalemate()) return { score: { cp: 0 }, bestMove: null, pv: [], depth: 0 }
  return engine.evaluate(fen, depth, multiPv)
}

const whiteToMove = (fen: string) => fen.split(' ')[1] === 'w'
const toWhitePov = (fen: string, s: Score): Score => (whiteToMove(fen) ? s : negate(s))
const whiteWin = (fen: string, s: Score): number => (whiteToMove(fen) ? winPercent(s) : winForMover(s))

export async function analyzeGame(
  game: { id: string; pgn: string; color: Color },
  engine: ChessEngine,
  options: AnalyzeOptions = {},
): Promise<GameAnalysis> {
  const { depth = 12, confirmDepth = 16, minSeverity = 'mistake', onProgress } = options
  const chess = new Chess()
  chess.loadPgn(game.pgn)
  const history = chess.history({ verbose: true })
  const clocks = new Map(chess.getComments().map((c) => [c.fen, parseClock(c.comment)]))
  const fens = history.length ? [history[0].before, ...history.map((m) => m.after)] : [chess.fen()]
  const playerColor = game.color === 'white' ? 'w' : 'b'

  const evals: Evaluation[] = []
  for (let i = 0; i < fens.length; i++) {
    evals.push(await evaluatePosition(fens[i], engine, depth, 2))
    onProgress?.(i + 1, fens.length)
  }

  const lossAt = (i: number) => {
    const before = winPercent(evals[i].score)
    const after = winForMover(evals[i + 1].score)
    return { before, after, loss: Math.max(0, before - after) }
  }

  // Auffällige Züge des Spielers gründlicher nachprüfen, damit kein Fehlalarm zur Trainingskarte wird.
  for (let i = 0; i < history.length; i++) {
    if (history[i].color !== playerColor || confirmDepth <= depth) continue
    const sev = classify(lossAt(i).loss)
    if (!sev || SEVERITY_RANK[sev] < SEVERITY_RANK[minSeverity]) continue
    evals[i] = { ...(await engine.evaluate(fens[i], confirmDepth, 2)) }
    evals[i + 1] = await evaluatePosition(fens[i + 1], engine, confirmDepth, 2)
  }

  const counts: Record<Severity, number> = { inaccuracy: 0, mistake: 0, blunder: 0 }
  const labelCounts: GameAnalysis['labelCounts'] = { white: {}, black: {} }
  const acc: Record<'w' | 'b', number[]> = { w: [], b: [] }
  const moves: MoveReview[] = []
  const mistakes: Mistake[] = []

  for (let i = 0; i < history.length; i++) {
    const move = history[i]
    const color: Color = move.color === 'w' ? 'white' : 'black'
    const { before, after, loss } = lossAt(i)
    const uci = uciOf(move)
    const best = evals[i]
    const isBest = best.bestMove === uci
    const second = best.second ? winPercent(best.second.score) : null
    const prevOppLoss = i > 0 ? lossAt(i - 1).loss : 0
    const hadMate = 'mate' in best.score && best.score.mate > 0
    const label = labelMove({
      ply: i,
      loss,
      isBest,
      before,
      after,
      secondGap: second === null ? null : winPercent(best.score) - second,
      sacrifice: isSacrifice(fens[i + 1], move.to, move.captured),
      chanceAvailable: prevOppLoss >= 20 || hadMate,
    })
    labelCounts[color][label] = (labelCounts[color][label] ?? 0) + 1
    acc[move.color].push(moveAccuracy(loss))
    const evalWhite = toWhitePov(fens[i + 1], evals[i + 1].score)
    const clockSec = clocks.get(fens[i + 1]) ?? null
    moves.push({
      ply: i,
      color,
      san: move.san,
      uci,
      from: move.from,
      to: move.to,
      fenBefore: fens[i],
      fenAfter: fens[i + 1],
      evalWhite,
      winWhite: whiteWin(fens[i + 1], evals[i + 1].score),
      loss,
      label,
      bestUci: best.bestMove,
      bestSan: best.bestMove ? uciToSan(fens[i], best.bestMove) : null,
      clockSec,
    })

    if (move.color !== playerColor) continue
    const severity = classify(loss)
    if (!severity) continue
    counts[severity]++
    if (SEVERITY_RANK[severity] < SEVERITY_RANK[minSeverity] || !best.bestMove || isBest) continue

    const refutation = evals[i + 1].bestMove
    const oppAfter = evals[i + 1].score
    let kind: MistakeKind = 'other'
    if (hadMate) kind = 'missed_mate'
    else if ('mate' in oppAfter && oppAfter.mate > 0) kind = 'allowed_mate'
    else if (prevOppLoss >= 20) kind = 'missed_punish'
    else if (refutation && playUci(fens[i + 1], refutation)?.captured) kind = 'hanging'

    mistakes.push({
      id: `${game.id}#${i}`,
      gameId: game.id,
      ply: i,
      moveNumber: Math.floor(i / 2) + 1,
      color,
      fenBefore: fens[i],
      playedSan: move.san,
      playedUci: uci,
      bestUci: best.bestMove,
      bestSan: uciToSan(fens[i], best.bestMove) ?? best.bestMove,
      pv: best.pv,
      refutationUci: refutation,
      winBefore: before,
      winAfter: after,
      lossPct: loss,
      severity,
      kind,
      phase: phaseOf(fens[i], i),
      clockSec,
    })
  }

  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 100)
  const opp = playerColor === 'w' ? 'b' : 'w'
  return {
    gameId: game.id,
    accuracy: mean(acc[playerColor]),
    opponentAccuracy: mean(acc[opp]),
    counts,
    labelCounts,
    startEvalWhite: toWhitePov(fens[0], evals[0].score),
    moves,
    mistakes,
    plies: history.length,
    labelsVersion: 2,
  }
}

export const KIND_TEXT: Record<MistakeKind, string> = {
  hanging: 'Material eingestellt',
  allowed_mate: 'Checkmate zugelassen',
  missed_mate: 'Checkmate verpasst',
  missed_punish: 'Gegnerfehler nicht bestraft',
  other: 'Stellungsfehler',
}

export const PHASE_TEXT: Record<Phase, string> = {
  opening: 'Eröffnung',
  middlegame: 'Mittelspiel',
  endgame: 'Endspiel',
}

export function formatScore(s: Score): string {
  if ('mate' in s) return s.mate === 0 ? '#' : `${s.mate < 0 ? '-' : ''}M${Math.abs(s.mate)}`
  const v = s.cp / 100
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}`
}
