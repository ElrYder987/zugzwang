// Übersicht: links das Rätsel des Tages zum Spielen, rechts der Tagesplan, Lernpfad und die letzte Partie.
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import type { View } from '../App'
import { AreaTiles, useTrainingState, type Area } from '../components/AreaTiles'
import { Board } from '../components/Board'
import { LineTrainer, type LineResult } from '../components/LineTrainer'
import { db, type StoredGame as Game } from '../lib/db'
import { getDailyState, loadMixed, pickDaily, setDailyDone, type DailyState } from '../lib/daily'
import { addXp, levelOf, markPlanBlock, rankOf, today } from '../lib/progress'
import { THEME_NAMES, type Puzzle } from '../lib/puzzles'
import { Lessons } from './Lessons'
import { Openings } from './Openings'
import { PuzzleSession } from './Puzzles'
import { Train } from './Train'
import { PathCard } from '../components/PathCard'
import { NewsStrip } from '../components/NewsStrip'
import { Vision } from './Vision'

const BLOCKS: Area[] = ['fehler', 'taktik', 'endspiel', 'brettblick', 'eroeffnung']
const fmt = (n: number) => n.toLocaleString('de-DE').replace(/\./g, ' ')

function greeting(d = new Date()) {
  const day = d.toLocaleDateString('de-DE', { weekday: 'long' })
  const h = d.getHours()
  const part = h < 11 ? 'morgen' : h < 14 ? 'mittag' : h < 18 ? 'nachmittag' : 'abend'
  return `${day}${part}`
}

export function Today({ onOpen }: { onOpen: (v: View) => void }) {
  const [active, setActive] = useState<Area | null>(null)
  const state = useTrainingState(active)
  const lastGame = useLiveQuery(() => db.games.orderBy('endTime').last(), [])

  if (!state.ready || !state.progress || !state.stats) return <p className="muted">Lade …</p>
  const { progress, stats } = state
  const doneToday = (progress.plan[today()] ?? []) as string[]
  const finish = async (b: Area) => {
    const before = BLOCKS.filter((x) => doneToday.includes(x)).length
    await markPlanBlock(b)
    if (before === BLOCKS.length - 1 && !doneToday.includes(b)) await addXp(50)
    setActive(null)
  }

  if (active === 'eroeffnung') return <Openings onlyDue={state.openingDue > 0} onFinished={() => finish('eroeffnung')} />
  if (active === 'fehler') return <Train onOpen={onOpen} limit={5} onFinished={() => finish('fehler')} />
  if (active === 'taktik') return <PuzzleSession theme={state.theme} limit={6} onBack={() => setActive(null)} onFinished={() => finish('taktik')} />
  if (active === 'brettblick') return <Vision initial={state.vision} onFinished={() => finish('brettblick')} />
  if (active === 'endspiel') return <Lessons initialId={state.nextEndgame.id} onExit={() => finish('endspiel')} />

  const pick = (a: Area) => {
    if (a === 'fehler' && !state.mistakesDue) return onOpen({ name: 'home' })
    setActive(a)
  }
  const done = BLOCKS.filter((b) => doneToday.includes(b)).length
  const next = BLOCKS.find((b) => !doneToday.includes(b) && (b !== 'fehler' || state.mistakesDue > 0))
  const xpToday = progress.days[today()] ?? 0
  const detail: Record<Area, string> = {
    fehler: state.mistakesDue ? `${Math.min(5, state.mistakesDue)} Stellungen aus deinen Partien` : 'Gerade nichts fällig',
    taktik: `6 Aufgaben · ${THEME_NAMES[state.theme] ?? 'Mix'}`,
    endspiel: state.nextEndgame.title.split(/[:(]/)[0].trim(),
    brettblick: `${state.visionName} · 2 Minuten`,
    eroeffnung: state.openingDue ? `${state.openingDue} Linien wiederholen` : 'Eine neue Linie lernen',
  }

  return (
    <div className="home">
      <div className="home-top">
        <HomePuzzle onOpen={() => onOpen({ name: 'daily' })} />
        <aside className="home-side">
          <section className="panel home-plan">
            <div className="home-plan__head">
              <div>
                <span className="eyebrow">{greeting()}</span>
                <h1>{done === BLOCKS.length ? 'Alles geschafft für heute' : 'Dein Plan für heute'}</h1>
              </div>
              <span className="home-plan__count"><b>{done}</b> von {BLOCKS.length}</span>
            </div>
            <div className="home-plan__bar"><i style={{ width: `${(100 * done) / BLOCKS.length}%` }} /></div>
            <ol className="home-plan__list">
              {BLOCKS.map((b) => {
                const isDone = doneToday.includes(b)
                const idle = b === 'fehler' && !state.mistakesDue && !isDone
                return (
                  <li key={b}>
                    <button className={`plan-row plan-row--${b} ${isDone ? 'is-done' : ''} ${b === next ? 'is-next' : ''} ${idle ? 'is-idle' : ''}`} onClick={() => pick(b)}>
                      <span className="plan-row__check" aria-hidden>{isDone ? '✓' : ''}</span>
                      <span className="plan-row__text">
                        <b>{AREA_NAME[b]}</b>
                        <small>{detail[b]}</small>
                      </span>
                      <span className="plan-row__go" aria-hidden>›</span>
                    </button>
                  </li>
                )
              })}
            </ol>
            {next ? (
              <button className="primary big-btn home-plan__cta" onClick={() => pick(next)}>
                {done ? 'Weiter' : 'Los geht’s'}: {AREA_NAME[next]}
              </button>
            ) : (
              <p className="muted home-plan__done">Heute {xpToday} XP. Alles Weitere ist Bonus, zum Beispiel ein Puzzle-Sprint.</p>
            )}
          </section>
          <PathCard onOpen={() => onOpen({ name: 'path' })} />
          <LastGame game={lastGame} onOpen={onOpen} />
        </aside>
      </div>

      <h2 className="home-section">Frei trainieren</h2>
      <AreaTiles state={state} onPick={pick} />

      <div className="home-extras">
        <button className="panel home-extra" onClick={() => onOpen({ name: 'sprint' })}>
          <img src={`${import.meta.env.BASE_URL}pieces/celtic/wQ.svg`} alt="" />
          <span><b>Puzzle-Sprint</b><small>3 Minuten, 3 Fehler erlaubt</small></span>
        </button>
        <button className="panel home-extra" onClick={() => onOpen({ name: 'stats' })}>
          <span className="home-extra__num">{Math.round(stats.rating)}</span>
          <span><b>Taktik-Wertung</b><small>{fmt(stats.played)} Aufgaben · {progress.lessonsDone.length} Lektionen</small></span>
        </button>
        <a className="panel home-extra" href="#/ranks">
          <span className="home-extra__num">{levelOf(progress.xp).level}</span>
          <span><b>{rankOf(levelOf(progress.xp).level)}</b><small>{fmt(progress.xp)} XP · alle Ränge</small></span>
        </a>
        <button className="panel home-extra" onClick={() => onOpen({ name: 'guess' })}>
          <img src={`${import.meta.env.BASE_URL}pieces/celtic/wK.svg`} alt="" />
          <span><b>Zug raten</b><small>Finde die Züge aus Profipartien</small></span>
        </button>
      </div>

      <NewsStrip onGuess={(i) => i.roundId && onOpen({ name: 'guess', roundId: i.roundId })} />
    </div>
  )
}

const AREA_NAME: Record<Area, string> = { fehler: 'Meine Fehler', taktik: 'Taktik', endspiel: 'Endspiel', brettblick: 'Brettblick', eroeffnung: 'Eröffnung' }

/** Das Rätsel des Tages direkt auf der Übersicht spielbar. */
function HomePuzzle({ onOpen }: { onOpen: () => void }) {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [daily, setDaily] = useState<DailyState | null>(null)
  const [result, setResult] = useState<LineResult | null>(null)
  const [reveal, setReveal] = useState(0)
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
  const motif = puzzle?.themes.map((t) => THEME_NAMES[t]).find(Boolean)
  return (
    <div className="home-board">
      <div className="home-board__frame">
        {puzzle ? (
          <LineTrainer key={`${puzzle.id}-${round}`} fen={puzzle.fen} line={puzzle.moves} color={side} acceptAnyMate revealSignal={reveal} onResult={onResult} />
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
              ? result.clean ? `Gelöst! Motiv: ${motif ?? 'Taktik'}.` : `Das war die Lösung. Motiv: ${motif ?? 'Taktik'}.`
              : daily?.done ? 'Heute schon erledigt. Morgen kommt ein neues.' : `${side === 'white' ? 'Weiß' : 'Schwarz'} am Zug · Schwierigkeit ${puzzle?.rating ?? '…'}`}
          </small>
        </span>
        {result || daily?.done ? (
          <button className="secondary" onClick={() => { setResult(null); setRound((n) => n + 1) }}>Nochmal</button>
        ) : (
          <button className="secondary" onClick={() => setReveal((n) => n + 1)}>Lösung</button>
        )}
        <button className="link" onClick={onOpen} title="Groß öffnen">Groß</button>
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
  const res = game.result === 'win' ? 'Gewonnen' : game.result === 'draw' ? 'Remis' : 'Verloren'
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
  return m ? m[1] : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
}
