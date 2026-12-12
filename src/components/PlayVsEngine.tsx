// Übungspartie gegen Stockfish aus einer festen Stellung mit Ziel (Matt setzen, umwandeln, Remis halten).
import { Chess } from 'chess.js'
import { useEffect, useRef, useState } from 'react'
import { playUci } from '../lib/analyze'
import { checkGoal, userCp, type Goal, type GoalCheck } from '../lib/goals'
import { getEngine } from '../lib/pipeline'
import { Board } from './Board'

interface Props {
  fen: string
  goal: Goal
  maxMoves: number
  depth?: number
  onResult: (r: GoalCheck & { moves: number }) => void
}

export function PlayVsEngine({ fen, goal, maxMoves, depth = 14, onResult }: Props) {
  const user = new Chess(fen).turn()
  const [pos, setPos] = useState(fen)
  const [last, setLast] = useState<[string, string] | null>(null)
  const [moves, setMoves] = useState(0)
  const [thinking, setThinking] = useState(false)
  const [status, setStatus] = useState<GoalCheck>({ state: 'running' })
  const alive = useRef(true)
  useEffect(() => () => void (alive.current = false), [])

  const finish = (r: GoalCheck, n: number) => {
    setStatus(r)
    onResult({ ...r, moves: n })
  }

  const onMove = async (uci: string) => {
    const m = playUci(pos, uci)
    if (!m) return
    const n = moves + 1
    setMoves(n)
    setPos(m.after)
    setLast([m.from, m.to])
    setThinking(true)
    const engine = getEngine()
    const ev = new Chess(m.after).isGameOver() ? null : await engine.evaluate(m.after, depth)
    if (!alive.current) return
    const cp = ev ? userCp(ev.score, false) : null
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
    if (!alive.current) return
    setPos(reply.after)
    setLast([reply.from, reply.to])
    setThinking(false)
    const replyCheck = checkGoal(goal, reply.after, user, n, maxMoves, null)
    if (replyCheck.state !== 'running') finish(replyCheck, n)
  }

  const interactive = status.state === 'running' && !thinking
  return (
    <div>
      <Board fen={pos} orientation={user === 'w' ? 'white' : 'black'} interactive={interactive} onMove={onMove} lastMove={last} />
      <p className="muted">Zug {moves} von höchstens {maxMoves}{thinking ? ' · Stockfish denkt …' : ''}</p>
    </div>
  )
}
