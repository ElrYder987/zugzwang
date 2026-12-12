// Puzzle-Sprint (3 Minuten, 3 Fehler) und Rätsel des Tages.
import { useEffect, useRef, useState } from 'react'
import { LineTrainer, type LineResult } from '../components/LineTrainer'
import { getDailyState, loadMixed, pickDaily, pickSprint, setDailyDone, sprintTarget, type DailyState } from '../lib/daily'
import { getSetting, setSetting } from '../lib/db'
import { addXp, signalWrong, today } from '../lib/progress'
import { THEME_NAMES, type Puzzle } from '../lib/puzzles'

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
    return (
      <div>
        <section className="panel hero">
          <div>
            {onBack && <button className="link" onClick={onBack}>← Taktik</button>}
            <h1>Puzzle-Sprint</h1>
            <p className="muted">3 Minuten, 3 Fehler. Die Puzzles fangen leicht an und werden mit jedem Treffer schwerer. Trainiert Mustererkennung unter Zeitdruck, wie in deinen 10-Minuten-Partien.</p>
          </div>
          <div className="stat"><span className="big">{best}</span><span className="muted">Dein Rekord</span></div>
        </section>
        {phase === 'end' && (
          <section className="panel center">
            <div className="big">{score}</div>
            <p className="muted">{score > 0 && score >= best ? 'Neuer Rekord!' : 'gelöste Puzzles'} · zuletzt bei Schwierigkeit {sprintTarget(score)}</p>
            {misses.length > 0 && (
              <p>Übersehen: {misses.map((p) => p.themes.filter((t) => THEME_NAMES[t]).map((t) => THEME_NAMES[t])[0] ?? 'Taktik').join(', ')}. Genau diese Motive lohnen sich im normalen Taktiktraining.</p>
            )}
          </section>
        )}
        {phase === 'idle' && (
          <div className="sprint-rules">
            <div><span>⏱️</span><b>3:00</b><small>Minuten auf der Uhr</small></div>
            <div><span>❤️❤️❤️</span><b>3 Leben</b><small>jeder Fehler kostet eins</small></div>
            <div><span>📈</span><b>immer schwerer</b><small>jeder Treffer hebt das Niveau</small></div>
          </div>
        )}
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="primary big-btn sprint-go" onClick={start}><span className="emo">{phase === 'end' ? '🔁' : '⚡'}</span>{phase === 'end' ? 'Nochmal' : 'Sprint starten'}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="train">
      <div className={`train-board ${flash === 'good' ? 'flash-good' : ''}`}>
        {puzzle && <LineTrainer key={puzzle.id} fen={puzzle.fen} line={puzzle.moves} color={sideOf(puzzle)} acceptAnyMate onResult={onResult} onWrong={onWrong} />}
      </div>
      <aside className="panel train-side">
        <div className="sprint-head">
          <div className="stat"><span className="big">{score}</span><span className="muted">gelöst</span></div>
          <div className="stat"><span className={`big ${left <= 20 ? 'danger' : ''}`}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span><span className="muted">Zeit</span></div>
          <div className="stat"><span className="big lives">{'●'.repeat(LIVES - misses.length)}<span className="lost">{'●'.repeat(misses.length)}</span></span><span className="muted">Leben</span></div>
        </div>
        {puzzle && <h2>{sideOf(puzzle) === 'white' ? 'Weiß' : 'Schwarz'} am Zug</h2>}
        <p className="muted">Ein falscher Zug kostet ein Leben, dann kommt sofort das nächste Puzzle.</p>
        <button className="secondary" onClick={() => finish(score)}>Beenden</button>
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
        <strong>{state.done ? (state.clean ? 'Gelöst. Morgen gibt es ein neues.' : 'Erledigt. Morgen gibt es ein neues.') : `${sideOf(puzzle) === 'white' ? 'Weiß' : 'Schwarz'} am Zug · Schwierigkeit ${puzzle.rating}`}</strong>
        <span className="muted">{state.done ? 'Du kannst es dir trotzdem nochmal ansehen.' : 'Ein Puzzle, jeden Tag ein anderes.'}</span>
      </button>
    )
  }

  const onResult = async (r: LineResult) => {
    setResult(r)
    if (!state.done) {
      await setDailyDone(r.clean)
      await addXp(r.clean ? 25 : 5)
      setState({ ...state, done: true, clean: r.clean })
    }
  }

  return (
    <div className="train">
      <div className="train-board">
        <LineTrainer key={puzzle.id} fen={puzzle.fen} line={puzzle.moves} color={sideOf(puzzle)} acceptAnyMate revealSignal={reveal} onResult={onResult} />
      </div>
      <aside className="panel train-side">
        <p className="eyebrow">Rätsel des Tages · {new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h2>{sideOf(puzzle) === 'white' ? 'Weiß' : 'Schwarz'} am Zug</h2>
        <p className="muted">Schwierigkeit {puzzle.rating}. Nimm dir Zeit: Hier zählt nur, dass du es ohne Fehlversuch schaffst.</p>
        {result ? (
          <div className={`feedback ${result.clean ? 'good' : ''}`}>
            <p>{result.clean ? 'Gelöst! +25 XP.' : 'Hier ist die Lösung.'} Motiv: {name ?? 'Taktik'}.</p>
          </div>
        ) : (
          state.done ? <p className="muted">Heute schon erledigt. Spiel es gern nochmal durch.</p> : <button className="secondary" onClick={() => setReveal((n) => n + 1)}>Lösung zeigen</button>
        )}
      </aside>
    </div>
  )
}
