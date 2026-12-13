// Übersicht: links das Rätsel des Tages, rechts „Heute trainieren“ (geführte Einheit aus lib/today), Lernpfad und letzte Partie.
import { Chess } from 'chess.js'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import type { View } from '../App'
import { useTrainingState } from '../components/AreaTiles'
import { WeekCard } from '../components/WeekCard'
import { Board } from '../components/Board'
import { LineTrainer, type LineResult } from '../components/LineTrainer'
import { db, type StoredGame as Game } from '../lib/db'
import { getDailyState, loadMixed, pickDaily, setDailyDone, type DailyState } from '../lib/daily'
import { addXp, levelOf, rankOf, today } from '../lib/progress'
import { buildSession, markStepDone, type SessionStep } from '../lib/today'
import { mainThemeName, type Puzzle } from '../lib/puzzles'
import { Lessons } from './Lessons'
import { Openings } from './Openings'
import { PuzzleSession } from './Puzzles'
import { Train } from './Train'
import { NewsStrip } from '../components/NewsStrip'
import { Vision } from './Vision'
import { Path } from './Path'

const fmt = (n: number) => n.toLocaleString('de-DE').replace(/\./g, ' ')

function greeting(d = new Date()) {
  const day = d.toLocaleDateString('de-DE', { weekday: 'long' })
  const h = d.getHours()
  const part = h < 11 ? 'morgen' : h < 14 ? 'mittag' : h < 18 ? 'nachmittag' : 'abend'
  return `${day}${part}`
}

export function Today({ onOpen }: { onOpen: (v: View) => void }) {
  const [active, setActive] = useState<SessionStep | null>(null)
  const [steps, setSteps] = useState<SessionStep[] | null>(null)
  const [refresh, setRefresh] = useState(0)
  const state = useTrainingState(refresh)
  const lastGame = useLiveQuery(() => db.games.orderBy('endTime').last(), [])
  useEffect(() => { buildSession().then(setSteps) }, [refresh])

  if (!state.ready || !state.progress || !state.stats || !steps) return <p className="muted">Lade …</p>
  const { progress, stats } = state

  const finish = async (st: SessionStep) => {
    const wasLast = steps.filter((x) => !x.done && x.id !== st.id).length === 0 && !st.done
    await markStepDone(st.id)
    if (wasLast) await addXp(50)
    setActive(null)
    setRefresh((n) => n + 1)
    window.scrollTo(0, 0)
  }
  const back = () => { setActive(null); setRefresh((n) => n + 1) }

  // Schritte, die hier eingebettet laufen, haken sich am Ende selbst ab. Alles andere öffnet die Seite.
  if (active) {
    const v = active.view.name
    if (active.view.name === 'train') return <Train key={active.id} onOpen={onOpen} limit={active.view.kind ? active.minutes : 6} kind={active.view.kind} onFinished={() => finish(active)} />
    if (v === 'puzzles') return <PuzzleSession theme={state.theme} limit={6} onBack={back} onFinished={() => finish(active)} />
    if (v === 'openings') return <Openings onlyDue={state.openingDue > 0} onFinished={() => finish(active)} onAbort={back} />
    if (v === 'vision') return <Vision initial={active.id === 'schwaeche' ? 'hanging' : state.vision} onFinished={() => finish(active)} onAbort={back} />
    if (v === 'lessons') return <Lessons initialId={state.nextEndgame.id} onExit={() => finish(active)} onAbort={back} />
    if (v === 'path') return <Path autoStart onNodeDone={() => finish(active)} onAbort={back} />
  }
  const start = (st: SessionStep) => {
    if (['train', 'puzzles', 'openings', 'vision', 'lessons', 'path'].includes(st.view.name)) {
      setActive(st)
      window.scrollTo(0, 0)
    } else {
      // Bot-Partie oder Import: die Seite öffnen und den Schritt als begonnen abhaken
      void markStepDone(st.id)
      onOpen(st.view)
    }
  }
  const done = steps.filter((x) => x.done).length
  const next = steps.find((x) => !x.done)
  const minutesLeft = steps.filter((x) => !x.done).reduce((m, x) => m + x.minutes, 0)
  const xpToday = progress.days[today()] ?? 0

  return (
    <div className="home">
      <div className="home-top">
        <HomePuzzle />
        <aside className="home-side">
          <section className="panel home-plan">
            <div className="home-plan__head">
              <div>
                <span className="eyebrow">{greeting()}</span>
                <h1>{next ? 'Heute trainieren' : 'Alles geschafft für heute'}</h1>
              </div>
              <span className="home-plan__count"><b>{done}</b> von {steps.length}</span>
            </div>
            <div className="home-plan__bar"><i style={{ width: `${steps.length ? (100 * done) / steps.length : 0}%` }} /></div>
            <ol className="home-plan__list">
              {steps.map((st) => (
                <li key={st.id}>
                  <button className={`plan-row plan-row--${st.area} ${st.done ? 'is-done' : ''} ${st === next ? 'is-next' : ''}`} onClick={() => start(st)} title={st.reason}>
                    <span className="plan-row__check" aria-hidden>{st.done ? '✓' : ''}</span>
                    <span className="plan-row__text">
                      <b>{st.title}</b>
                      <small>{st.reason}</small>
                    </span>
                    <span className="plan-row__min">{st.minutes} Min</span>
                  </button>
                </li>
              ))}
            </ol>
            {next ? (
              <button className="primary big-btn home-plan__cta" onClick={() => start(next)}>
                {done ? `Weiter: ${next.title}` : `Starten · etwa ${minutesLeft} Minuten`}
              </button>
            ) : (
              <p className="muted home-plan__done">Heute {xpToday} XP gesammelt. Alles Weitere ist Bonus. <button className="link" onClick={() => onOpen({ name: 'sprint' })}>Puzzle-Sprint starten</button></p>
            )}
          </section>
          <LastGame game={lastGame} onOpen={onOpen} />
          <WeekCard days={progress.days} onOpen={onOpen} />
        </aside>
      </div>

      <h2 className="home-section">Mehr</h2>
      <div className="home-extras">
        <button className="panel home-extra" onClick={() => onOpen({ name: 'sprint' })}>
          <img src={`${import.meta.env.BASE_URL}pieces/celtic/wQ.svg`} alt="" />
          <span><b>Puzzle-Sprint</b><small>3 Minuten, 3 Fehler erlaubt</small></span>
        </button>
        <button className="panel home-extra" onClick={() => onOpen({ name: 'stats' })}>
          <img src={`${import.meta.env.BASE_URL}pieces/celtic/wR.svg`} alt="" />
          <span><b>Deine Statistik</b><small>Taktik-Wertung {Math.round(stats.rating)} · {fmt(stats.played)} Aufgaben</small></span>
        </button>
        <a className="panel home-extra" href="#/ranks">
          <img src={`${import.meta.env.BASE_URL}pieces/celtic/wK.svg`} alt="" />
          <span><b>Rang: {rankOf(levelOf(progress.xp).level)}</b><small>{fmt(progress.xp)} XP · alle Ränge ansehen</small></span>
        </a>
      </div>

      <NewsStrip onGuess={(i) => i.roundId && onOpen({ name: 'guess', roundId: i.roundId })} />
    </div>
  )
}


/** Das Rätsel des Tages direkt auf der Übersicht spielbar. */
function HomePuzzle() {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [daily, setDaily] = useState<DailyState | null>(null)
  const [result, setResult] = useState<LineResult | null>(null)
  const [reveal, setReveal] = useState(0)
  const [hintN, setHintN] = useState(0)
  const [hint, setHint] = useState<string | null>(null)
  const [hintLevel, setHintLevel] = useState(0)
  const [round, setRound] = useState(0)
  useEffect(() => {
    loadMixed().then((l) => setPuzzle(pickDaily(l, today())))
    getDailyState().then(setDaily)
  }, [])
  const side = puzzle ? (puzzle.fen.split(' ')[1] === 'w' ? 'black' : 'white') : 'white'
  const onResult = async (r: LineResult) => {
    setResult(r)
    if (daily && !daily.done) {
      await setDailyDone(r.clean)
      await addXp(r.clean ? 25 : 5)
      setDaily({ ...daily, done: true, clean: r.clean })
    }
  }
  const motif = puzzle ? mainThemeName(puzzle) : null
  return (
    <div className="home-board">
      <div className="home-board__frame">
        {puzzle ? (
          <LineTrainer key={`${puzzle.id}-${round}`} fen={puzzle.fen} line={puzzle.moves} color={side} acceptAnyMate revealSignal={reveal} hintSignal={hintN} onHint={(h) => { setHint(h?.text ?? null); setHintLevel(h?.level ?? 0) }} onResult={onResult} />
        ) : (
          <div className="home-board__ph" />
        )}
      </div>
      <div className="home-board__bar">
        <span className={`turn-dot turn-dot--${side}`} />
        <span className="home-board__title">
          <b>Rätsel des Tages</b>
          <small>
            {result
              ? result.clean ? `Gelöst! Motiv: ${motif ?? 'Taktik'}.` : result.solved ? `${result.mistakes ? 'Mit Fehlversuch' : 'Mit Tipp'} geschafft. Motiv: ${motif ?? 'Taktik'}.` : `Das war die Lösung. Motiv: ${motif ?? 'Taktik'}.`
              : hint ? `Tipp: ${hint}` : daily?.done ? 'Heute schon erledigt. Morgen kommt ein neues.' : `${side === 'white' ? 'Weiß' : 'Schwarz'} am Zug · Wertung ${puzzle?.rating ?? '…'}`}
          </small>
        </span>
        {result || daily?.done ? (
          <button className="secondary" onClick={() => { setResult(null); setHint(null); setHintLevel(0); setHintN(0); setRound((n) => n + 1) }}>Nochmal</button>
        ) : (
          hintN === 0 || (hint && hintLevel < 2) ? (
            <button className="secondary" onClick={() => setHintN((n) => n + 1)}>{hintN === 0 ? 'Tipp' : 'Noch ein Tipp'}</button>
          ) : (
            <button className="secondary" onClick={() => setReveal((n) => n + 1)}>Lösung zeigen</button>
          )
        )}
      </div>
    </div>
  )
}

function LastGame({ game, onOpen }: { game: Game | undefined; onOpen: (v: View) => void }) {
  if (!game) {
    return (
      <button className="panel home-last" onClick={() => onOpen({ name: 'home' })}>
        <span className="home-last__text">
          <span className="eyebrow">Partien</span>
          <b>Hol deine chess.com-Partien</b>
          <small>Aus deinen Fehlern entstehen die besten Trainingskarten.</small>
        </span>
        <span className="plan-row__go" aria-hidden>›</span>
      </button>
    )
  }
  const res = game.result === 'win' ? 'Gewonnen' : game.result === 'draw' ? 'Draw' : 'Verloren'
  const a = game.analysis
  return (
    <button className="panel home-last" onClick={() => onOpen({ name: 'review', gameId: game.id })}>
      <div className="home-last__board"><Board fen={lastFen(game.pgn)} orientation={game.color} coordinates={false} /></div>
      <span className="home-last__text">
        <span className="eyebrow">Letzte Partie · {new Date(game.endTime * 1000).toLocaleDateString('de-DE')}</span>
        <b><span className={`res res--${game.result}`}>{res}</span> gegen {game.opponent}</b>
        <small>{a ? `Genauigkeit ${a.accuracy.toFixed(1).replace('.', ',')} · ${a.counts.blunder} Blunder · ${a.counts.mistake} Mistakes` : 'Noch nicht analysiert. Zur Analyse.'}</small>
      </span>
      <span className="plan-row__go" aria-hidden>›</span>
    </button>
  )
}

function lastFen(pgn: string): string {
  const m = pgn.match(/\[CurrentPosition "([^"]+)"\]/)
  if (m) return m[1]
  try {
    const c = new Chess()
    c.loadPgn(pgn)
    return c.fen()
  } catch {
    return 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
  }
}
