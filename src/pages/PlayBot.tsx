// Trainingspartie gegen einen Übungsgegner. Der Coach warnt vor Patzern, bevor du sie spielst.
import { Chess } from 'chess.js'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { View } from '../App'
import { Board, type Arrow } from '../components/Board'
import { EvalBar } from '../components/EvalBar'
import { sanShow } from '../lib/explain'
import { analyzeGame, playUci } from '../lib/analyze'
import { clkComment, fmtClock, TIME_CONTROLS, timeReport, type TimeControl } from '../lib/clock'
import { BOTS, botLine, botMove, getBotRecord, loadMirrorBot, recommendedBot, recordBotGame, type BotEvent, type BotLevel, type BotRecord } from '../lib/bot'
import { getSetting, setSetting } from '../lib/db'
import { coachThreshold, getCoachHistory, LOUD, QUIET, recordCoach } from '../lib/coach'
import { db } from '../lib/db'
import { getEngine } from '../lib/pipeline'
import { addXp } from '../lib/progress'
import { newCard } from '../lib/srs'
import { negate, winForMover, winPercent, type Score } from '../lib/winprob'

// Coach-Warnung als Übung: Erst selbst die Antwort des Gegners finden (find), dann Auflösung (found/shown).
type Pending = { uci: string; loss: number; reply: string | null; winAfter: number; stage: 'find' | 'found' | 'shown'; tries: number; guess: string | null }

export function PlayBot({ onOpen }: { onOpen: (v: View) => void }) {
  const [level, setLevel] = useState<BotLevel>(BOTS[2])
  // Spiegel-Bot aus deinen Partien (ab 5 analysierten)
  const [mirror, setMirror] = useState<BotLevel | null>(null)
  useEffect(() => { void loadMirrorBot().then(setMirror) }, [])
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
  // Patzer-Schwelle: sinkt auf „leise“, wenn du die letzten Warnungen meist selbst gelöst hast
  const [threshold, setThreshold] = useState(LOUD)
  useEffect(() => { void getCoachHistory().then((h) => setThreshold(coachThreshold(h))) }, [])
  const [game, setGame] = useState<Chess | null>(null)
  const [fen, setFen] = useState('')
  const [last, setLast] = useState<[string, string] | null>(null)
  const [thinking, setThinking] = useState(false)
  const [pending, setPending] = useState<Pending | null>(null)
  const [threat, setThreat] = useState<Arrow | null>(null)
  const [warnings, setWarnings] = useState(0)
  const [selfFound, setSelfFound] = useState(0)
  const [evalWhite, setEvalWhite] = useState<{ win: number; score: Score }>({ win: 50, score: { cp: 0 } })
  const [over, setOver] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const bestBefore = useRef<Score | null>(null)
  // Schachuhr: Restzeiten, Beginn des laufenden Zugs, eigene Zugzeiten für die Auswertung
  const [tc, setTc] = useState<TimeControl>(TIME_CONTROLS[0])
  const clock = useRef({ w: 0, b: 0 })
  const turnStart = useRef(0)
  const myTimes = useRef<number[]>([])
  const overRef = useRef(false)
  const [, setTick] = useState(0)

  const engine = getEngine()
  const userChar = color === 'white' ? 'w' : 'b'
  const timed = tc.baseMs > 0

  useEffect(() => {
    getSetting('botClock').then((id) => setTc(TIME_CONTROLS.find((t) => t.id === id) ?? TIME_CONTROLS[0]))
  }, [])

  /** Zieht die verbrauchte Zeit der Seite ab, gibt Bedenkzeit dazu und schreibt die Restzeit als PGN-Kommentar. */
  const punch = (c: Chess, side: 'w' | 'b'): number => {
    const now = Date.now()
    const used = now - turnStart.current
    turnStart.current = now
    if (!timed) return used
    clock.current[side] = Math.max(0, clock.current[side] - used) + tc.incMs
    c.setComment(clkComment(clock.current[side]))
    return used
  }

  // Uhr anzeigen und Zeitüberschreitung erkennen
  useEffect(() => {
    if (!timed || !game || over) return
    const id = window.setInterval(() => {
      const side = game.turn()
      const left = clock.current[side] - (Date.now() - turnStart.current)
      if (left <= 0 && !overRef.current) {
        clock.current[side] = 0
        // Hat die andere Seite kein Mate-Material mehr (nur King, oder King mit einem Bishop oder Knight), ist es Draw wie auf chess.com.
        const other = side === 'w' ? 'b' : 'w'
        const rest = game.board().flat().filter((p) => p && p.color === other && p.type !== 'k')
        const onlyKing = rest.length === 0 || (rest.length === 1 && (rest[0]!.type === 'b' || rest[0]!.type === 'n'))
        overRef.current = true
        if (onlyKing) { setOver('Zeit abgelaufen, aber Draw: Der Gegenseite fehlt das Material zum Checkmate.'); finishGame(0.5) }
        else if (side === userChar) { setOver('Zeit abgelaufen. Verloren.'); finishGame(0) }
        else { setOver(`Zeit abgelaufen bei ${level.name}. Gewonnen!`); finishGame(1) }
      }
      setTick((t) => t + 1)
    }, 200)
    return () => window.clearInterval(id)
  }, [timed, game, over]) // eslint-disable-line react-hooks/exhaustive-deps

  const updateEval = async (f: string) => {
    const ev = await engine.evaluate(f, 10)
    const whiteToMove = f.split(' ')[1] === 'w'
    const s = whiteToMove ? ev.score : negate(ev.score)
    setEvalWhite({ win: whiteToMove ? winPercent(ev.score) : winForMover(ev.score), score: s })
    return ev
  }

  const checkOver = (c: Chess) => {
    if (overRef.current) return true
    if (!c.isGameOver()) return false
    overRef.current = true
    const res = c.isCheckmate() ? (c.turn() === userChar ? 'Checkmate. Du hast verloren.' : 'Checkmate! Du hast gewonnen.') : `Draw: ${c.isStalemate() ? 'Stalemate, wer am Zug ist, hat keinen legalen Zug.' : c.isInsufficientMaterial() ? 'zu wenig Material zum Mattsetzen.' : c.isThreefoldRepetition() ? 'dreimal dieselbe Stellung.' : '50 Züge ohne Schlag und ohne Pawn-Zug.'}`
    setOver(res)
    addXp(c.isCheckmate() && c.turn() !== userChar ? 40 : 20)
    finishGame(c.isCheckmate() ? (c.turn() === userChar ? 0 : 1) : 0.5)
    return true
  }

  const botTurn = async (c: Chess) => {
    setThinking(true)
    const uci = await botMove(c.fen(), level, engine)
    if (overRef.current) return setThinking(false)
    let botSan = ''
    let captured = ''
    if (uci) {
      const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined })
      punch(c, m.color)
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
    setSelfFound(0)
    setPending(null)
    setThreat(null)
    setEloChange(null)
    setSpeech(null)
    lastUserWin.current = null
    recorded.current = false
    overRef.current = false
    clock.current = { w: tc.baseMs, b: tc.baseMs }
    myTimes.current = []
    turnStart.current = Date.now()
    say('greet')
    if (color === 'black') await botTurn(c)
    else bestBefore.current = (await updateEval(c.fen())).score
  }

  const commit = async (uci: string) => {
    if (!game || overRef.current) return
    const m = game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined })
    myTimes.current.push(punch(game, m.color))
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
    if (loss >= threshold) {
      setWarnings((w) => w + 1)
      setFen(after.after)
      setPending({ uci, loss, reply: evAfter?.bestMove ?? null, winAfter, stage: evAfter?.bestMove ? 'find' : 'shown', tries: 0, guess: null })
      return
    }
    await commit(uci)
  }

  // Der Spieler zieht für den Gegner: Findet er die Widerlegung seines eigenen Zugs?
  const guessReply = async (g: string) => {
    if (!pending || pending.stage !== 'find') return
    const pos = playUci(fen, g)
    if (!pos) return
    let right = g === pending.reply || new Chess(pos.after).isCheckmate()
    if (!right) {
      setThinking(true)
      const ev = await engine.evaluate(pos.after, 10)
      setThinking(false)
      // Gleich stark wie die beste Antwort: dein Gewinnanteil danach höchstens 8 Punkte über dem nach der besten
      right = winPercent(ev.score) <= pending.winAfter + 8
    }
    if (right) {
      setSelfFound((n) => n + 1)
      setPending({ ...pending, stage: 'found', guess: g })
      void recordCoach(true).then((h) => setThreshold(coachThreshold(h)))
    } else {
      const tries = pending.tries + 1
      setPending({ ...pending, tries, guess: null, stage: tries >= 2 ? 'shown' : 'find' })
      if (tries >= 2) void recordCoach(false).then((h) => setThreshold(coachThreshold(h)))
    }
  }

  const takeBack = () => {
    if (!game) return
    setFen(game.fen())
    setPending(null)
  }

  const showThreat = async () => {
    if (!game) return
    // Im Check ist die Drohung klar, und mit vertauschtem Zugrecht wäre die Stellung ungültig.
    if (game.inCheck()) return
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
    const result = over?.includes('gewonnen') ? 'win' : over === 'Draw.' ? 'draw' : 'loss'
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
    const initial = (b: BotLevel) => b.name.replace(/^(Opa|Frau|Professor) /, '')[0]
    return (
      <div className="train train--preview train--nopreview-mobile">
        <div className="train-board">
          <Board fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" orientation={color} />
        </div>
        <aside className="panel train-side og-side pb-side">
          <div className="pz-head">
            <h1 className="og-title">Gegen den Bot</h1>
            <span className="pz-rating"><b>{record?.elo ?? 600}</b><small>Deine Bot-Elo · {record?.games ?? 0} Partien</small></span>
          </div>
          <div className="pb-hero">
            <span className="bot-avatar bot-avatar--lg" style={{ ['--hue' as string]: level.hue }}>{initial(level)}</span>
            <div>
              <b>{level.name} <span className="muted">· {level.rating}</span></b>
              <small>{level.title} · {level.style}</small>
            </div>
          </div>
          <p className="pb-quote">„{level.lines.greet[0]}“</p>
          <p className="muted pb-bio">{level.bio}{level.id === rec.id ? ' Passt gerade gut zu deiner Stärke.' : ''}</p>
          <div className="pb-grid" role="listbox" aria-label="Gegner">
            {BOTS.map((b) => (
              <button key={b.id} role="option" aria-selected={level.id === b.id} className={`pb-bot ${level.id === b.id ? 'on' : ''}`} onClick={() => setLevel(b)} title={`${b.name} · ${b.rating}`}>
                <span className="bot-avatar" style={{ ['--hue' as string]: b.hue }}>{initial(b)}</span>
                <small>{b.rating}</small>
                {record?.beaten.includes(b.id) && <i className="pb-beaten" title="schon besiegt">✓</i>}
                {b.id === rec.id && <i className="pb-rec" title="passt zu dir" />}
              </button>
            ))}
          </div>
          {mirror && (
            <button className={`pb-mirror ${level.id === 'mirror' ? 'on' : ''}`} onClick={() => setLevel(mirror)} aria-pressed={level.id === 'mirror'}>
              <span className="bot-avatar" style={{ ['--hue' as string]: mirror.hue }}>{initial(mirror)}</span>
              <span><b>Dein Spiegel · {mirror.rating}</b><small>Spielt mit deinen typischen Fehlern. Bestrafe sie.</small></span>
            </button>
          )}
          <div className="pb-opts">
            <div className="pb-seg" role="radiogroup" aria-label="Farbe">
              <button role="radio" aria-checked={color === 'white'} className={color === 'white' ? 'on' : ''} onClick={() => setColor('white')}>Weiß</button>
              <button role="radio" aria-checked={color === 'black'} className={color === 'black' ? 'on' : ''} onClick={() => setColor('black')}>Schwarz</button>
            </div>
            <label className="pb-clock">Uhr
              <select value={tc.id} onChange={(e) => { const t = TIME_CONTROLS.find((x) => x.id === e.target.value) ?? TIME_CONTROLS[0]; setTc(t); void setSetting('botClock', t.id) }}>
                {TIME_CONTROLS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </label>
          </div>
          <label className="toggle"><input type="checkbox" checked={coach} onChange={(e) => setCoach(e.target.checked)} /> Coach warnt vor Patzern</label>
          <label className="toggle"><input type="checkbox" checked={voice} onChange={(e) => { setVoice(e.target.checked); setSetting('botVoice', e.target.checked ? '1' : '0') }} /> Sprüche vorlesen</label>
          <button className="primary big-btn og-go pb-go" onClick={start}>Spielen</button>
        </aside>
      </div>
    )
  }

  const arrows: Arrow[] = []
  if (pending?.stage === 'found' && pending.guess) arrows.push({ from: pending.guess.slice(0, 2), to: pending.guess.slice(2, 4), color: 'green' })
  if (pending?.stage === 'shown' && pending.reply) arrows.push({ from: pending.reply.slice(0, 2), to: pending.reply.slice(2, 4), color: 'red' })
  if (threat) arrows.push(threat)
  const myTurn = !over && !thinking && !pending && game.turn() === userChar
  const botChar = userChar === 'w' ? 'b' : 'w'
  const clockFor = (c: 'w' | 'b') => (!over && game.turn() === c ? clock.current[c] - (Date.now() - turnStart.current) : clock.current[c])
  return (
    <div className="train">
      <div className={`train-board play-board ${over ? "is-over" : ""}`}>
        <PlayerLine
          avatar={<span className="player-avatar bot-avatar" style={{ ['--hue' as string]: level.hue }}>{level.name.replace(/^(Opa|Frau|Professor) /, '')[0]}</span>}
          name={level.name}
          rating={level.rating}
          clock={timed ? clockFor(botChar) : null}
          active={!over && game.turn() === botChar}
        />
        <div className="board-row">
          <EvalBar winWhite={evalWhite.win} score={evalWhite.score} orientation={color} />
          <Board fen={fen} orientation={color} interactive={myTurn || (pending?.stage === 'find' && !thinking)} onMove={pending ? guessReply : onMove} lastMove={pending ? [pending.uci.slice(0, 2), pending.uci.slice(2, 4)] : last} arrows={arrows} />
        </div>
        <PlayerLine
          avatar={<span className="player-avatar me">Du</span>}
          name="Du"
          rating={record?.elo ?? 600}
          clock={timed ? clockFor(userChar) : null}
          active={!over && game.turn() === userChar}
        />
      </div>
      <aside className="panel train-side og-side pb-game">
        {speech && <p className="bot-bubble" key={speech}><strong>{level.name}:</strong> {speech}</p>}
        <p className="muted">{coach ? `${threshold === QUIET ? 'Coach leise, nur große Patzer' : 'Coach an'} · ${warnings} ${warnings === 1 ? 'Warnung' : 'Warnungen'}${warnings ? ` · ${selfFound} selbst erkannt` : ''}` : 'Coach aus'}</p>
        {eloChange !== null && <p className={`feedback ${eloChange > 0 ? "good" : eloChange < 0 ? "bad" : ""}`}>Deine Bot-Elo: {record?.elo} ({eloChange >= 0 ? '+' : ''}{eloChange})</p>}
        <h2>{over ?? (pending ? 'Prüf deinen Zug' : thinking ? 'Denke …' : game.turn() === userChar ? 'Du bist am Zug' : 'Gegner am Zug')}</h2>
        {pending && (
          <div className={`feedback ${pending.stage === 'found' ? 'good' : 'bad'}`}>
            {pending.stage === 'find' && <p><strong>Halt!</strong> Dieser Zug kostet dich etwa {Math.round(pending.loss)} Prozentpunkte Gewinnchance. {pending.tries ? 'Das war es nicht. Noch ein Versuch: ' : ''}Was spielt der Gegner jetzt? Zieh seinen Zug auf dem Brett.</p>}
            {pending.stage === 'found' && <p><strong>Richtig erkannt.</strong> Genau diese Antwort hättest du vor dem Ziehen suchen müssen. Nimm den Zug zurück und such einen besseren.</p>}
            {pending.stage === 'shown' && <p><strong>Halt!</strong> Dieser Zug kostet dich etwa {Math.round(pending.loss)} Prozentpunkte Gewinnchance. Der rote Pfeil zeigt die Antwort des Gegners.</p>}
            <div className="row">
              {pending.stage === 'find'
                ? <button className="secondary" onClick={() => { setPending({ ...pending, stage: 'shown' }); void recordCoach(false).then((h) => setThreshold(coachThreshold(h))) }}>Zeig es mir</button>
                : <button className="primary" onClick={takeBack}>Zurücknehmen</button>}
              <button className="link" onClick={() => commit(pending.uci)}>Trotzdem spielen</button>
            </div>
          </div>
        )}
        {myTurn && !game?.inCheck() && <button className="secondary" onClick={showThreat}>Was droht der Gegner?</button>}
        {!over && <p className="muted">Vor jedem Zug: Was will der Gegner? Hängt etwas? Check, Schlag, Drohung?</p>}
        <MoveList sans={game.history()} />
        {over && timed && myTimes.current.length > 0 && <TimeSummary times={myTimes.current} base={tc.baseMs} left={clock.current[userChar]} firstMoveNo={1} />}
        <div className="row">
          {over ? (
            <>
              <button className="primary" disabled={saving} onClick={saveAndReview}>{saving ? 'Analysiere …' : 'Partie analysieren'}</button>
              <button className="secondary" onClick={() => setGame(null)}>Neue Partie</button>
            </>
          ) : (
            <button className="link" onClick={() => { overRef.current = true; setOver('Aufgegeben.'); finishGame(0) }}>Aufgeben</button>
          )}
        </div>
      </aside>
    </div>
  )
}

function MoveList({ sans }: { sans: string[] }) {
  const ref = useRef<HTMLOListElement>(null)
  useEffect(() => { ref.current?.scrollTo({ top: ref.current.scrollHeight }) }, [sans.length])
  if (!sans.length) return null
  return (
    <ol className="pb-moves" ref={ref}>
      {Array.from({ length: Math.ceil(sans.length / 2) }, (_, r) => (
        <li key={r} className={r === Math.ceil(sans.length / 2) - 1 ? 'last' : ''}>
          <span className="move-no">{r + 1}.</span>
          <span>{sanShow(sans[2 * r])}</span>
          <span>{sans[2 * r + 1] ? sanShow(sans[2 * r + 1]) : ''}</span>
        </li>
      ))}
    </ol>
  )
}

function PlayerLine({ avatar, name, rating, clock, active }: { avatar: ReactNode; name: string; rating: number; clock: number | null; active: boolean }) {
  return (
    <div className={`player-line${active ? ' to-move' : ''}`}>
      {avatar}
      <span>{name} <span className="muted">({rating})</span></span>
      {clock !== null && <span className={`clock ${active ? 'on' : ''} ${clock < 30_000 ? 'low' : ''}`}><strong>{fmtClock(clock)}</strong></span>}
    </div>
  )
}

function TimeSummary({ times, base, left, firstMoveNo }: { times: number[]; base: number; left: number; firstMoveNo: number }) {
  const r = timeReport(times, base, left, firstMoveNo)
  return (
    <div className="time-summary">
      <h3>Deine Zeit</h3>
      <p className="muted">{r.moves} Züge · Ø {(r.avgMs / 1000).toFixed(1).replace('.', ',')} s pro Zug{r.longest && r.moves >= 5 ? ` · am längsten Zug ${r.longest.moveNo} mit ${Math.round(r.longest.ms / 1000)} s` : ''} · Rest {fmtClock(left)}</p>
      {r.tips.length ? <ul>{r.tips.map((t) => <li key={t}>{t}</li>)}</ul> : <p>Gute Zeiteinteilung.</p>}
    </div>
  )
}
