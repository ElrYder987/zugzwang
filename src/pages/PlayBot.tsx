// Trainingspartie gegen einen Übungsgegner. Der Coach warnt vor Patzern, bevor du sie spielst.
import { Chess } from 'chess.js'
import { useEffect, useRef, useState } from 'react'
import type { View } from '../App'
import { Board, type Arrow } from '../components/Board'
import { EvalBar } from '../components/EvalBar'
import { analyzeGame, playUci } from '../lib/analyze'
import { BOTS, botLine, botMove, getBotRecord, recommendedBot, recordBotGame, type BotEvent, type BotLevel, type BotRecord } from '../lib/bot'
import { getSetting, setSetting } from '../lib/db'
import { db } from '../lib/db'
import { getEngine } from '../lib/pipeline'
import { addXp } from '../lib/progress'
import { newCard } from '../lib/srs'
import { negate, winForMover, winPercent, type Score } from '../lib/winprob'

type Pending = { uci: string; loss: number; reply: string | null }

export function PlayBot({ onOpen }: { onOpen: (v: View) => void }) {
  const [level, setLevel] = useState<BotLevel>(BOTS[2])
  const [record, setRecord] = useState<BotRecord | null>(null)
  const [eloChange, setEloChange] = useState<number | null>(null)
  const [speech, setSpeech] = useState<string | null>(null)
  const [voice, setVoice] = useState(false)
  const lastUserWin = useRef<number | null>(null)
  const recorded = useRef(false)

  useEffect(() => {
    getBotRecord().then((r) => { setRecord(r); setLevel(recommendedBot(r.elo)) })
    getSetting('botVoice').then((v) => setVoice(v === '1'))
  }, [])

  const say = (event: BotEvent, chance = 1) => {
    if (Math.random() > chance) return
    const text = botLine(level, event)
    setSpeech(text)
    if (voice && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(text)
      u.lang = 'de-DE'
      u.pitch = level.voice.pitch
      u.rate = level.voice.rate
      window.speechSynthesis.speak(u)
    }
  }

  const finishGame = async (result: number) => {
    if (recorded.current) return
    recorded.current = true
    say(result === 1 ? 'lose' : result === 0 ? 'win' : 'draw')
    const before = record?.elo ?? 600
    const r = await recordBotGame(level, result)
    setRecord(r)
    setEloChange(r.elo - before)
  }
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
    finishGame(c.isCheckmate() ? (c.turn() === userChar ? 0 : 1) : 0.5)
    return true
  }

  const botTurn = async (c: Chess) => {
    setThinking(true)
    const uci = await botMove(c.fen(), level, engine)
    let botSan = ''
    let captured = ''
    if (uci) {
      const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined })
      setLast([m.from, m.to])
      setFen(c.fen())
      botSan = m.san
      captured = m.captured ?? ''
    }
    setThinking(false)
    if (checkOver(c)) return
    const ev = await updateEval(c.fen())
    bestBefore.current = ev.score
    const userWin = winPercent(ev.score)
    const prev = lastUserWin.current
    lastUserWin.current = userWin
    if (prev !== null && userWin - prev >= 25) say('botBlunder')
    else if (prev !== null && prev - userWin >= 25) say('userBlunder')
    else if (botSan.includes('+')) say('check', 0.6)
    else if ('qrbn'.includes(captured) && captured) say('capture', 0.5)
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
    setEloChange(null)
    setSpeech(null)
    lastUserWin.current = null
    recorded.current = false
    say('greet')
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
    const rec = recommendedBot(record?.elo ?? 600)
    return (
      <div>
        <section className="panel hero">
          <div>
            <span className="eyebrow">Bot-Leiter</span>
            <h1>Gegen den Bot spielen</h1>
            <p className="muted">Zwölf Gegner von 250 bis über 2000. Die schwachen Bots machen menschliche Fehler: Sie übersehen Drohungen und schlagen gierig. Spiel ohne Uhr und mach vor jedem Zug den Blunder-Check.</p>
          </div>
          <div className="stat"><span className="big">{record?.elo ?? 600}</span><span className="muted">Deine Bot-Elo · {record?.games ?? 0} Partien</span></div>
        </section>
        <section className="panel">
          <div className="bot-grid">
            {BOTS.map((b) => (
              <button key={b.id} className={`bot-card ${level.id === b.id ? 'on' : ''}`} onClick={() => setLevel(b)}>
                <span className="bot-avatar" style={{ ['--hue' as string]: b.hue }}>{b.name.replace(/^(Opa|Frau|Professor) /, '')[0]}</span>
                <span className="bot-info">
                  <strong>{b.name} {record?.beaten.includes(b.id) && <span title="schon besiegt">✓</span>}</strong>
                  <span className="muted">{b.title} · {b.rating}</span>
                </span>
                {b.id === rec.id && <span className="badge">passt zu dir</span>}
              </button>
            ))}
          </div>
          <div className="bot-detail">
            <span className="bot-avatar big" style={{ ['--hue' as string]: level.hue }}>{level.name.replace(/^(Opa|Frau|Professor) /, '')[0]}</span>
            <div>
              <h2>{level.name} <span className="muted">· etwa {level.rating} · {level.style}</span></h2>
              <p>{level.bio}</p>
              <p className="bot-quote">„{level.lines.greet[0]}“</p>
            </div>
          </div>
          <div className="row" style={{ marginTop: 16 }}>
            <button className={color === 'white' ? 'primary' : 'secondary'} onClick={() => setColor('white')}>Weiß</button>
            <button className={color === 'black' ? 'primary' : 'secondary'} onClick={() => setColor('black')}>Schwarz</button>
            <label className="toggle"><input type="checkbox" checked={coach} onChange={(e) => setCoach(e.target.checked)} /> Coach warnt vor Patzern</label>
            <label className="toggle"><input type="checkbox" checked={voice} onChange={(e) => { setVoice(e.target.checked); setSetting('botVoice', e.target.checked ? '1' : '0') }} /> Sprüche vorlesen</label>
          </div>
          <button className="primary big-btn" style={{ marginTop: 16 }} onClick={start}><span className="emo">⚔️</span>Partie gegen {level.name} starten</button>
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
        <div className="bot-detail small">
          <span className="bot-avatar" style={{ ['--hue' as string]: level.hue }}>{level.name.replace(/^(Opa|Frau|Professor) /, '')[0]}</span>
          <div>
            <strong>{level.name}</strong> <span className="muted">· {level.rating}</span>
            {speech && <p className="bot-bubble" key={speech}>{speech}</p>}
          </div>
        </div>
        <p className="muted">{coach ? `Coach an · ${warnings} Warnungen` : 'Coach aus'}</p>
        {eloChange !== null && <p className="feedback good">Deine Bot-Elo: {record?.elo} ({eloChange >= 0 ? '+' : ''}{eloChange})</p>}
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
            <button className="link" onClick={() => { setOver('Aufgegeben.'); finishGame(0) }}>Aufgeben</button>
          )}
        </div>
      </aside>
    </div>
  )
}
