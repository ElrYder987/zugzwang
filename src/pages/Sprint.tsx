// Puzzle-Sprint (3 Minuten, 3 Fehler) und Rätsel des Tages.
import { useEffect, useRef, useState } from 'react'
import { LineTrainer, type LineResult } from '../components/LineTrainer'
import { Board } from '../components/Board'
import { getDailyState, loadMixed, pickDaily, pickSprint, setDailyDone, sprintTarget, type DailyState } from '../lib/daily'
import { getSetting, setSetting } from '../lib/db'
import { addXp, signalRight, signalWrong, today } from '../lib/progress'
import { THEME_NAMES, type Puzzle } from '../lib/puzzles'
import type { Hint } from '../lib/hint'
import { ToMove } from '../components/ToMove'

const SECONDS = 180
const LIVES = 3

const sideOf = (p: Puzzle): 'white' | 'black' => (p.fen.split(' ')[1] === 'w' ? 'black' : 'white')

export function Sprint({ onBack }: { onBack?: () => void }) {
  const [list, setList] = useState<Puzzle[] | null>(null)
  const [phase, setPhase] = useState<'idle' | 'run' | 'end'>('idle')
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [score, setScore] = useState(0)
  const [misses, setMisses] = useState<Puzzle[]>([])
  const [left, setLeft] = useState(SECONDS)
  const [best, setBest] = useState(0)
  const [flash, setFlash] = useState<'good' | 'bad' | null>(null)
  const used = useRef(new Set<string>())
  const endAt = useRef(0)
  const busy = useRef(false)

  useEffect(() => {
    loadMixed().then(setList)
    getSetting('sprintBest').then((v) => setBest(Number(v ?? 0)))
  }, [])

  const finish = async (final: number) => {
    setPhase('end')
    await addXp(10 + final * 3)
    if (final > best) {
      setBest(final)
      await setSetting('sprintBest', String(final))
    }
  }

  useEffect(() => {
    if (phase !== 'run') return
    const id = window.setInterval(() => {
      const l = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000))
      setLeft(l)
      if (l === 0) {
        window.clearInterval(id)
        finish(score)
      }
    }, 250)
    return () => window.clearInterval(id)
  }, [phase, score]) // eslint-disable-line react-hooks/exhaustive-deps

  const nextPuzzle = (solved: number) => {
    if (!list) return
    const p = pickSprint(list, solved, used.current)
    if (!p) return finish(solved)
    used.current.add(p.id)
    setPuzzle(p)
    busy.current = false
  }

  const start = () => {
    used.current = new Set()
    setScore(0)
    setMisses([])
    setLeft(SECONDS)
    endAt.current = Date.now() + SECONDS * 1000
    setPhase('run')
    nextPuzzle(0)
  }

  const onResult = (r: LineResult) => {
    if (busy.current || phase !== 'run' || !r.clean) return
    busy.current = true
    const s = score + 1
    setScore(s)
    setFlash('good')
    signalRight()
    window.setTimeout(() => { setFlash(null); nextPuzzle(s) }, 350)
  }
  const onWrong = () => {
    if (busy.current || phase !== 'run' || !puzzle) return
    busy.current = true
    signalWrong()
    const m = [...misses, puzzle]
    setMisses(m)
    setFlash('bad')
    window.setTimeout(() => {
      setFlash(null)
      if (m.length >= LIVES) finish(score)
      else nextPuzzle(score)
    }, 600)
  }

  if (!list) return <p className="muted">Lade Puzzles …</p>

  if (phase === 'idle' || phase === 'end') {
    const sample = misses[misses.length - 1] ?? list[0]
    const missed = [...new Set(misses.map((p) => p.themes.filter((t) => THEME_NAMES[t]).map((t) => THEME_NAMES[t])[0] ?? 'Taktik'))]
    return (
      <div className="train train--preview">
        <div className="train-board">
          {sample && <Board fen={sample.fen} orientation={sideOf(sample)} />}
        </div>
        <aside className="panel train-side og-side">
          {onBack && <button className="link sp-back" onClick={onBack}>← Taktik</button>}
          <div className="pz-head">
            <h1 className="og-title">Puzzle-Sprint</h1>
            <span className="pz-rating"><b>{best}</b><small>Dein Rekord</small></span>
          </div>
          {phase === 'end' ? (
            <div className="sp-result">
              <b>{score}</b>
              <span>{score > 0 && score >= best ? 'Neuer Rekord!' : score === 1 ? 'Puzzle gelöst' : 'Puzzles gelöst'}</span>
              <small>zuletzt bei Wertung {sprintTarget(score)}</small>
            </div>
          ) : (
            <p className="op-idea">Löse so viele Aufgaben wie möglich. Sie fangen leicht an und werden mit jedem Treffer schwerer. Trainiert schnelles Sehen, wie in deinen 10-Minuten-Partien.</p>
          )}
          {phase === 'end' && missed.length > 0 && (
            <p className="op-idea">Übersehen: <b>{missed.join(', ')}</b>. Genau diese Motive lohnen sich im normalen Taktiktraining.{misses.length ? ' Das Brett zeigt die letzte verpasste Aufgabe.' : ''}</p>
          )}
          <ul className="sp-rules">
            <li><b>3:00</b><span>Minuten auf der Uhr</span></li>
            <li><b>3</b><span>Fehler, dann ist Schluss</span></li>
            <li><b>↗</b><span>jeder Treffer hebt das Niveau</span></li>
          </ul>
          <button className="primary big-btn og-go sp-go" onClick={start}>{phase === 'end' ? 'Nochmal' : 'Sprint starten'}</button>
        </aside>
      </div>
    )
  }

  return (
    <div className="train">
      <div className={`train-board ${flash === 'good' ? 'flash-good' : ''}`}>
        {puzzle && <LineTrainer key={puzzle.id} fen={puzzle.fen} line={puzzle.moves} color={sideOf(puzzle)} acceptAnyMate onResult={onResult} onWrong={onWrong} />}
      </div>
      <aside className="panel train-side og-side">
        {puzzle && <ToMove color={sideOf(puzzle)} task="Finde den besten Zug. Schnell, aber sicher." state={flash} />}
        <div className="gs-stats sp-stats">
          <span><b>{score}</b><small>gelöst</small></span>
          <span><b className={left <= 20 ? 'danger' : ''}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b><small>Zeit</small></span>
          <span><b className="lives">{'●'.repeat(LIVES - misses.length)}<span className="lost">{'●'.repeat(misses.length)}</span></b><small>Leben</small></span>
        </div>
        <p className="muted">Ein falscher Zug kostet ein Leben, dann kommt sofort das nächste Puzzle.</p>
        <div className="row pz-actions cy-act">
          <button className="secondary" onClick={() => finish(score)}>Beenden</button>
        </div>
      </aside>
    </div>
  )
}

/** Rätsel des Tages: für alle gleich, einmal pro Tag. */
export function DailyPuzzle({ compact, onOpen }: { compact?: boolean; onOpen?: () => void }) {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [state, setState] = useState<DailyState | null>(null)
  const [result, setResult] = useState<LineResult | null>(null)
  const [reveal, setReveal] = useState(0)
  const [hintN, setHintN] = useState(0)
  const [hint, setHint] = useState<Hint | null>(null)
  const [wrong, setWrong] = useState(false)
  const [shown, setShown] = useState(false)
  const [round, setRound] = useState(0)

  useEffect(() => {
    loadMixed().then((l) => setPuzzle(pickDaily(l, today())))
    getDailyState().then(setState)
  }, [])

  if (!puzzle || !state) return compact ? null : <p className="muted">Lade Rätsel …</p>
  const name = puzzle.themes.filter((t) => THEME_NAMES[t]).map((t) => THEME_NAMES[t])[0]

  if (compact) {
    return (
      <button className="panel daily-card" onClick={onOpen}>
        <span className="eyebrow">Rätsel des Tages</span>
        <strong>{state.done ? (state.clean ? 'Gelöst. Morgen gibt es ein neues.' : 'Erledigt. Morgen gibt es ein neues.') : `${sideOf(puzzle) === 'white' ? 'Weiß' : 'Schwarz'} am Zug · Wertung ${puzzle.rating}`}</strong>
        <span className="muted">{state.done ? 'Du kannst es dir trotzdem nochmal ansehen.' : 'Ein Puzzle, jeden Tag ein anderes.'}</span>
      </button>
    )
  }

  const onResult = async (r: LineResult) => {
    setResult(r)
    setHint(null)
    if (!state.done) {
      await setDailyDone(r.clean)
      await addXp(r.clean ? 25 : 5)
      setState({ ...state, done: true, clean: r.clean })
    }
  }
  const color = sideOf(puzzle)
  const again = () => { setResult(null); setHint(null); setHintN(0); setWrong(false); setShown(false); setRound((n) => n + 1) }

  return (
    <div className="train">
      <div className="train-board">
        <LineTrainer key={`${puzzle.id}-${round}`} fen={puzzle.fen} line={puzzle.moves} color={color} acceptAnyMate revealSignal={reveal} hintSignal={hintN} onHint={(h) => { setHint(h); if (!h) setShown(false) }} onWrong={() => { setWrong(true); signalWrong() }} onResult={onResult} />
      </div>
      <aside className="panel train-side og-side">
        <p className="eyebrow dp-date">Rätsel des Tages · {new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <ToMove color={color} task="Finde den besten Zug. Nur der erste Versuch zählt." state={result ? (result.clean ? 'good' : 'bad') : wrong ? 'bad' : null} />
        <p className="muted pz-meta">Aufgabe {puzzle.rating}{state.done && !result ? ' · heute schon erledigt' : ''}</p>
        {result && (
          <div className={`feedback ${result.clean ? 'good' : ''}`}>
            <p>{result.clean ? (state.clean ? 'Gelöst! Morgen gibt es ein neues.' : 'Gelöst.') : 'Das war die Lösung. Merk dir das Muster.'}</p>
            <p className="muted">Motiv: {name ?? 'Taktik'}</p>
          </div>
        )}
        {!result && shown && <div className="feedback"><p>Der grüne Pfeil zeigt den Zug. Spiel ihn nach, damit sich das Muster einprägt.</p></div>}
        {!result && hint && !shown && <div className="feedback"><p><strong>Tipp:</strong> {hint.text}</p></div>}
        <div className="row pz-actions">
          {result ? (
            <button className="secondary" onClick={again}>Nochmal</button>
          ) : (
            <>
              {(hint?.level ?? 0) < 2 && <button className="secondary" onClick={() => setHintN((n) => n + 1)}>{hint ? 'Noch ein Tipp' : 'Tipp'}</button>}
              <button className="link" onClick={() => { setShown(true); setReveal((n) => n + 1) }}>Lösung zeigen</button>
            </>
          )}
        </div>
      </aside>
    </div>
  )
}
