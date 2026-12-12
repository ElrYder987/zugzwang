// Trainingspartie gegen einen Übungsgegner. Der Coach warnt vor Patzern, bevor du sie spielst.
import { Chess } from 'chess.js'
import { useRef, useState } from 'react'
import type { View } from '../App'
import { Board, type Arrow } from '../components/Board'
import { EvalBar } from '../components/EvalBar'
import { analyzeGame, playUci } from '../lib/analyze'
import { BOT_LEVELS, botMove, type BotLevel } from '../lib/bot'
import { db } from '../lib/db'
import { getEngine } from '../lib/pipeline'
import { addXp } from '../lib/progress'
import { newCard } from '../lib/srs'
import { negate, winForMover, winPercent, type Score } from '../lib/winprob'

type Pending = { uci: string; loss: number; reply: string | null }

export function PlayBot({ onOpen }: { onOpen: (v: View) => void }) {
  const [level, setLevel] = useState<BotLevel>(BOT_LEVELS[1])
  const [color, setColor] = useState<'white' | 'black'>('white')
  const [coach, setCoach] = useState(true)
  const [game, setGame] = useState<Chess | null>(null)
  const [fen, setFen] = useState('')
  const [last, setLast] = useState<[string, string] | null>(null)
  const [thinking, setThinking] = useState(false)
  const [pending, setPending] = useState<Pending | null>(null)
  const [threat, setThreat] = useState<Arrow | null>(null)
  const [warnings, setWarnings] = useState(0)
  const [evalWhite, setEvalWhite] = useState<{ win: number; score: Score }>({ win: 50, score: { cp: 0 } })
  const [over, setOver] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const bestBefore = useRef<Score | null>(null)

  const engine = getEngine()
  const userChar = color === 'white' ? 'w' : 'b'

  const updateEval = async (f: string) => {
    const ev = await engine.evaluate(f, 10)
    const whiteToMove = f.split(' ')[1] === 'w'
    const s = whiteToMove ? ev.score : negate(ev.score)
    setEvalWhite({ win: whiteToMove ? winPercent(ev.score) : winForMover(ev.score), score: s })
    return ev
  }

  const checkOver = (c: Chess) => {
    if (!c.isGameOver()) return false
    const res = c.isCheckmate() ? (c.turn() === userChar ? 'Du wurdest mattgesetzt.' : 'Matt! Du hast gewonnen.') : 'Remis.'
    setOver(res)
    addXp(c.isCheckmate() && c.turn() !== userChar ? 40 : 20)
    return true
  }

  const botTurn = async (c: Chess) => {
    setThinking(true)
    const uci = await botMove(c.fen(), level, engine)
    if (uci) {
      const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined })
      setLast([m.from, m.to])
      setFen(c.fen())
    }
    setThinking(false)
    if (checkOver(c)) return
    const ev = await updateEval(c.fen())
    bestBefore.current = ev.score
  }

  const start = async () => {
    const c = new Chess()
    setGame(c)
    setFen(c.fen())
    setLast(null)
    setOver(null)
    setWarnings(0)
    setPending(null)
    setThreat(null)
    if (color === 'black') await botTurn(c)
    else bestBefore.current = (await updateEval(c.fen())).score
  }

  const commit = async (uci: string) => {
    if (!game) return
    const m = game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined })
    setLast([m.from, m.to])
    setFen(game.fen())
    setPending(null)
    setThreat(null)
    if (checkOver(game)) return
    await botTurn(game)
  }

  const onMove = async (uci: string) => {
    if (!game || thinking) return
    if (!coach) return commit(uci)
    const after = playUci(game.fen(), uci)
    if (!after) return
    setThinking(true)
    const before = bestBefore.current ?? (await engine.evaluate(game.fen(), 10)).score
    const afterChess = new Chess(after.after)
    const evAfter = afterChess.isGameOver() ? null : await engine.evaluate(after.after, 10)
    setThinking(false)
    const winAfter = afterChess.isCheckmate() ? 100 : evAfter ? winForMover(evAfter.score) : 50
    const loss = winPercent(before) - winAfter
    if (loss >= 20) {
      setWarnings((w) => w + 1)
      setFen(after.after)
      setPending({ uci, loss, reply: evAfter?.bestMove ?? null })
      return
    }
    await commit(uci)
  }

  const takeBack = () => {
    if (!game) return
    setFen(game.fen())
    setPending(null)
  }

  const showThreat = async () => {
    if (!game) return
    // Was würde der Gegner spielen, wenn er jetzt am Zug wäre?
    const parts = game.fen().split(' ')
    parts[1] = parts[1] === 'w' ? 'b' : 'w'
    parts[3] = '-'
    const flipped = parts.join(' ')
    try {
      new Chess(flipped)
    } catch {
      return
    }
    const ev = await engine.evaluate(flipped, 10)
    if (ev.bestMove) setThreat({ from: ev.bestMove.slice(0, 2), to: ev.bestMove.slice(2, 4), color: 'red' })
  }

  const saveAndReview = async () => {
    if (!game) return
    setSaving(true)
    game.header('White', color === 'white' ? 'Du' : `Bot ${level.name}`, 'Black', color === 'black' ? 'Du' : `Bot ${level.name}`)
    const id = `local-${Date.now()}`
    const pgn = game.pgn()
    const result = over?.includes('gewonnen') ? 'win' : over === 'Remis.' ? 'draw' : 'loss'
    await db.games.put({ id, url: '', pgn, endTime: Math.floor(Date.now() / 1000), timeClass: 'training', timeControl: '-', color, opponent: `Bot ${level.name}`, opponentRating: level.rating, rating: 0, result, rated: false })
    const analysis = await analyzeGame({ id, pgn, color }, engine)
    await db.games.update(id, { analysis, analyzedAt: Date.now() })
    for (const mk of analysis.mistakes) if (!(await db.cards.get(mk.id))) await db.cards.put({ ...mk, card: newCard(), reviews: 0, lapses: 0 })
    setSaving(false)
    sessionStorage.setItem('zugzwang-summary', id)
    onOpen({ name: 'review', gameId: id })
  }

  if (!game) {
    return (
      <div>
        <section className="panel">
          <h1>Trainingspartie</h1>
          <p className="muted">Spiel ohne Uhr gegen einen Übungsgegner. Nimm dir Zeit für den Blunder-Check. Der Coach warnt dich, bevor du einen groben Fehler spielst.</p>
          <h2 style={{ marginTop: 16 }}>Gegner</h2>
          <div className="tiles">
            {BOT_LEVELS.map((l) => (
              <button key={l.id} className={`tile ${level.id === l.id ? 'done' : ''}`} onClick={() => setLevel(l)}>
                <strong>{l.name}</strong>
                <span className="muted">etwa {l.rating}</span>
              </button>
            ))}
          </div>
          <div className="row" style={{ marginTop: 16 }}>
            <button className={color === 'white' ? 'primary' : 'secondary'} onClick={() => setColor('white')}>Weiß</button>
            <button className={color === 'black' ? 'primary' : 'secondary'} onClick={() => setColor('black')}>Schwarz</button>
            <label className="toggle"><input type="checkbox" checked={coach} onChange={(e) => setCoach(e.target.checked)} /> Coach warnt vor Patzern</label>
          </div>
          <button className="primary big-btn" onClick={start}><span className="emo">⚔️</span>Partie starten</button>
        </section>
      </div>
    )
  }

  const arrows: Arrow[] = []
  if (pending?.reply) arrows.push({ from: pending.reply.slice(0, 2), to: pending.reply.slice(2, 4), color: 'red' })
  if (threat) arrows.push(threat)
  const myTurn = !over && !thinking && !pending && game.turn() === userChar
  return (
    <div className="train">
      <div className="train-board">
        <div className="board-row">
          <EvalBar winWhite={evalWhite.win} score={evalWhite.score} orientation={color} />
          <Board fen={fen} orientation={color} interactive={myTurn} onMove={onMove} lastMove={last} arrows={arrows} />
        </div>
      </div>
      <aside className="panel train-side">
        <p className="muted">Gegen {level.name} (~{level.rating}) · {coach ? `Coach an · ${warnings} Warnungen` : 'Coach aus'}</p>
        <h2>{over ?? (thinking ? 'Denke …' : game.turn() === userChar ? 'Du bist am Zug' : 'Gegner am Zug')}</h2>
        {pending && (
          <div className="feedback bad">
            <p><strong>Halt!</strong> Dieser Zug kostet dich etwa {Math.round(pending.loss)} Prozentpunkte Gewinnchance. Der rote Pfeil zeigt die Antwort des Gegners.</p>
            <div className="row">
              <button className="primary" onClick={takeBack}><span className="emo">↩️</span>Zurücknehmen</button>
              <button className="secondary" onClick={() => commit(pending.uci)}>Trotzdem spielen</button>
            </div>
          </div>
        )}
        {myTurn && <button className="secondary" onClick={showThreat}><span className="emo">👀</span>Was droht der Gegner?</button>}
        <p className="muted">Vor jedem Zug: Was will der Gegner? Hängt etwas? Schach, Schlag, Drohung?</p>
        <div className="row">
          {over ? (
            <>
              <button className="primary" disabled={saving} onClick={saveAndReview}>{saving ? 'Analysiere …' : 'Partie analysieren'}</button>
              <button className="secondary" onClick={() => setGame(null)}>Neue Partie</button>
            </>
          ) : (
            <button className="link" onClick={() => { setOver('Aufgegeben.'); }}>Aufgeben</button>
          )}
        </div>
      </aside>
    </div>
  )
}
