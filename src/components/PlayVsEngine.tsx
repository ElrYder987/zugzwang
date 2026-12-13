// Übungspartie gegen Stockfish aus einer festen Stellung mit Ziel (Matt setzen, umwandeln, Remis halten).
// Bei Misserfolg kann der Nutzer vor den Zug zurück, der die Stellung verdorben hat, statt ganz von vorn zu beginnen.
import { Chess } from 'chess.js'
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { playUci } from '../lib/analyze'
import { sanShow } from '../lib/explain'
import { checkGoal, culpritIndex, userCp, type Goal, type GoalCheck } from '../lib/goals'
import { getEngine } from '../lib/pipeline'
import { Board, type Arrow } from './Board'

/** Der eigene Zug, der am meisten gekostet hat. */
export interface Culprit {
  label: string // z. B. „14. Rxe4“
  before: number | null // Bewertung vor dem Zug aus Sicht des Nutzers (Centipawns)
  after: number | null
}

export interface PlayResult extends GoalCheck {
  moves: number
  culprit: Culprit | null
}

export interface PlayControl {
  /** Zurück vor den teuersten eigenen Zug. */
  takeBack: () => void
}

interface Props {
  fen: string
  goal: Goal
  maxMoves: number
  depth?: number
  onResult: (r: PlayResult) => void
  control?: Ref<PlayControl>
}

interface Ply {
  fenBefore: string // Stellung vor dem eigenen Zug
  lastBefore: [string, string] | null
  label: string
  move: [string, string]
  cpAfter: number | null
}

/** Bewertung einer Endstellung ohne Engine: Matt gegen den Nutzer, sonst Remis. */
function terminalCp(fen: string, user: 'w' | 'b'): number | null {
  const c = new Chess(fen)
  if (c.isCheckmate()) return c.turn() === user ? -10000 : 10000
  if (c.isGameOver()) return 0
  return null
}

export function PlayVsEngine({ fen, goal, maxMoves, depth = 14, onResult, control }: Props) {
  const user = new Chess(fen).turn()
  const [pos, setPos] = useState(fen)
  const [last, setLast] = useState<[string, string] | null>(null)
  const [moves, setMoves] = useState(0)
  const [thinking, setThinking] = useState(false)
  const [status, setStatus] = useState<GoalCheck>({ state: 'running' })
  const [badArrow, setBadArrow] = useState<Arrow | null>(null) // der zurückgenommene Zug, bis ein neuer gespielt ist
  const history = useRef<Ply[]>([])
  const startCp = useRef<number | null>(null)
  const culprit = useRef<number | null>(null)
  const alive = useRef(true)
  const epoch = useRef(0) // erhöht sich beim Zurücknehmen, damit alte Engine-Antworten verfallen
  useEffect(() => () => void (alive.current = false), [])
  useEffect(() => {
    // Ausgangsbewertung im Hintergrund, nur um den teuersten Zug zu finden.
    getEngine().evaluate(fen, Math.min(depth, 12)).then((ev) => {
      if (alive.current && ev) startCp.current = userCp(ev.score, true)
    }).catch(() => undefined)
  }, [fen, depth])

  const finish = (r: GoalCheck, n: number) => {
    setStatus(r)
    let c: Culprit | null = null
    if (r.state === 'failed' && history.current.length) {
      const i = culpritIndex(startCp.current, history.current.map((p) => p.cpAfter))
      culprit.current = i
      const p = history.current[i]
      c = { label: p.label, before: i === 0 ? startCp.current : history.current[i - 1].cpAfter, after: p.cpAfter }
    }
    onResult({ ...r, moves: n, culprit: c })
  }

  useImperativeHandle(control, () => ({
    takeBack: () => {
      const i = culprit.current ?? history.current.length - 1
      const p = history.current[i]
      if (!p) return
      epoch.current++
      history.current = history.current.slice(0, i)
      culprit.current = null
      setPos(p.fenBefore)
      setLast(p.lastBefore)
      setMoves(i)
      setThinking(false)
      setStatus({ state: 'running' })
      setBadArrow({ from: p.move[0], to: p.move[1], color: 'red' })
    },
  }))

  const onMove = async (uci: string) => {
    const m = playUci(pos, uci)
    if (!m) return
    const my = epoch.current
    const n = moves + 1
    const moveNo = Number(pos.split(' ')[5] ?? 1)
    const ply: Ply = { fenBefore: pos, lastBefore: last, label: `${moveNo}${user === 'w' ? '.' : '…'} ${sanShow(m.san)}`, move: [m.from, m.to], cpAfter: null }
    setBadArrow(null)
    history.current = [...history.current, ply]
    setMoves(n)
    setPos(m.after)
    setLast([m.from, m.to])
    setThinking(true)
    const engine = getEngine()
    const ev = new Chess(m.after).isGameOver() ? null : await engine.evaluate(m.after, depth)
    if (!alive.current || my !== epoch.current) return
    const cp = ev ? userCp(ev.score, false) : null
    ply.cpAfter = cp ?? terminalCp(m.after, user)
    const after = checkGoal(goal, m.after, user, n, maxMoves, cp, !!m.promotion)
    if (after.state !== 'running') {
      setThinking(false)
      return finish(after, n)
    }
    const reply = ev?.bestMove ? playUci(m.after, ev.bestMove) : null
    if (!reply) {
      setThinking(false)
      return
    }
    await new Promise((r) => setTimeout(r, 250))
    if (!alive.current || my !== epoch.current) return
    setPos(reply.after)
    setLast([reply.from, reply.to])
    setThinking(false)
    const replyCheck = checkGoal(goal, reply.after, user, n, maxMoves, null)
    if (replyCheck.state !== 'running') {
      if (replyCheck.state === 'failed') ply.cpAfter = terminalCp(reply.after, user) ?? ply.cpAfter
      finish(replyCheck, n)
    }
  }

  const interactive = status.state === 'running' && !thinking
  return (
    <div>
      <Board fen={pos} orientation={user === 'w' ? 'white' : 'black'} interactive={interactive} onMove={onMove} lastMove={last} arrows={badArrow ? [badArrow] : undefined} />
      <p className="muted">Zug {moves} von höchstens {maxMoves}{thinking ? ' · Stockfish denkt …' : ''}</p>
    </div>
  )
}
