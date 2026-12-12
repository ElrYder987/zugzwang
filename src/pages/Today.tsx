// Übersicht: die heutige Einheit als Angebot, Rang und Können, Bereichskacheln, Kennzahlen.
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { View } from '../App'
import { AreaTiles, useTrainingState, type Area } from '../components/AreaTiles'
import { Board } from '../components/Board'
import { Icon } from '../components/Icon'
import { db } from '../lib/db'
import { addXp, levelOf, markPlanBlock, rankOf, today } from '../lib/progress'
import { masteryOf, THEME_NAMES } from '../lib/puzzles'
import { Lessons } from './Lessons'
import { Openings } from './Openings'
import { PuzzleSession } from './Puzzles'
import { Train } from './Train'
import { DailyPuzzle } from './Sprint'
import { PathCard } from '../components/PathCard'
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
  const lvl = levelOf(progress.xp)
  const mastery = Object.entries(stats.themes)
    .filter(([t]) => THEME_NAMES[t])
    .sort((a, b) => b[1].tried - a[1].tried)
    .slice(0, 4)
  const summary = [
    state.mistakesDue ? `${Math.min(5, state.mistakesDue)} eigene Fehler` : null,
    `6 × ${THEME_NAMES[state.theme]}`,
    `1 Endspiel`,
    state.visionName,
  ].filter(Boolean).join(', ')
  const xpToday = progress.days[today()] ?? 0

  return (
    <div className="overview">
      <div className="today">
        <section className="panel today-hero">
          <span className="zz-hero-glow" />
          <div className="today-copy">
            <span className="eyebrow">{greeting()}</span>
            <h1 className="display-l">{done === BLOCKS.length ? 'Alles geschafft für heute.' : done ? 'Schön, weiter geht’s.' : 'Bereit für ein paar Züge?'}</h1>
            <p className="muted hero-text">
              {done === BLOCKS.length
                ? `Du hast heute ${xpToday} XP gesammelt. Alles Weitere ist Bonus.`
                : `Heute: ${summary}. Etwa 20 Minuten. Mach so viel, wie du Lust hast.`}
            </p>
            <div className="row hero-actions">
              {next && (
                <button className="primary big-btn" onClick={() => pick(next)}>
                  <span className="emo">🚀</span> {done ? 'Weiter' : 'Los geht’s'}
                </button>
              )}
              <button className="link" onClick={() => onOpen({ name: 'training' })}>Selbst wählen</button>
            </div>
          </div>
          <div className="today-ring">
            <Ring value={done} total={BLOCKS.length} />
            <span className="zz-eyebrow">Heutige Einheit</span>
          </div>
        </section>

        <section className="panel rank-card">
          <div className="zz-level">
            <div className="zz-level__badge">{lvl.level}</div>
            <div>
              <div className="zz-level__name">{rankOf(lvl.level)}</div>
              <div className="zz-level__sub">{fmt(progress.xp)} XP · noch {lvl.needed - lvl.into} bis {rankOf(lvl.level + 1)}</div>
            </div>
            <a className="rank-card__all" href="#/ranks">🪜 Alle Ränge</a>
          </div>
          <div className="zz-xp__bar" style={{ marginTop: 'var(--space-4)' }}>
            <div className="zz-xp__fill" style={{ width: `${(100 * lvl.into) / lvl.needed}%` }} />
          </div>
          <span className="zz-eyebrow" style={{ display: 'block', margin: 'var(--space-5) 0 var(--space-3)' }}>Dein Können</span>
          {mastery.length ? (
            <div className="zz-mastery">
              {mastery.map(([t, st]) => {
                const m = masteryOf(st)
                return (
                  <div key={t} style={{ display: 'contents' }}>
                    <span className="zz-mastery__name">{THEME_NAMES[t]}</span>
                    <span className="zz-pips" style={{ ['--pip' as string]: m >= 4 ? 'var(--area-fehler)' : 'var(--area-taktik)' }} title={`Stufe ${m} von 5`}>
                      {[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < m ? 'on' : ''} />)}
                    </span>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="muted">Löse ein paar Taktikaufgaben, dann siehst du hier, welche Motive du schon sicher kannst.</p>
          )}
        </section>
      </div>

      <PathCard onOpen={() => onOpen({ name: 'path' })} />

      <AreaTiles state={state} onPick={pick} />

      <div className="quick-tiles" style={{ marginTop: 'var(--space-5)' }}>
        <DailyPuzzle compact onOpen={() => onOpen({ name: 'daily' })} />
        <button className="panel daily-card" onClick={() => onOpen({ name: 'sprint' })}>
          <span className="eyebrow">Puzzle-Sprint</span>
          <strong>3 Minuten, 3 Fehler</strong>
          <span className="muted">Schnelle Muster für deine Rapid-Partien.</span>
        </button>
      </div>

      <div className="grid2 bottom-row">
        <section className="panel stats-card">
          <div className="zz-stat">
            <span className="zz-eyebrow">Taktik</span>
            <span className="zz-stat__v">{Math.round(stats.rating)}</span>
            <span className="zz-stat__d">{stats.played} Aufgaben</span>
          </div>
          <div className="zz-stat">
            <span className="zz-eyebrow">Heute</span>
            <span className="zz-stat__v">{xpToday}</span>
            <span className="zz-stat__d">XP gesammelt</span>
          </div>
          <div className="zz-stat">
            <span className="zz-eyebrow">Lektionen</span>
            <span className="zz-stat__v">{progress.lessonsDone.length}</span>
            <span className="zz-stat__d">abgeschlossen</span>
          </div>
        </section>
        <section className={`panel last-game ${lastGame ? 'has-game' : ''}`}>
          {lastGame ? (
            <>
              <div className="mini-board"><Board fen={lastFen(lastGame.pgn)} orientation={lastGame.color} coordinates={false} /></div>
              <div>
                <span className="zz-eyebrow">Letzte Partie · {new Date(lastGame.endTime * 1000).toLocaleDateString('de-DE')}</span>
                <h2 style={{ marginTop: 6 }}>{lastGame.result === 'win' ? 'Gewonnen' : lastGame.result === 'draw' ? 'Remis' : 'Verloren'} gegen {lastGame.opponent}</h2>
                <p className="muted">
                  {lastGame.analysis ? `${lastGame.analysis.counts.blunder} Blunder, ${lastGame.analysis.counts.mistake} Mistakes. Genauigkeit ${lastGame.analysis.accuracy.toFixed(1).replace('.', ',')}.` : 'Noch nicht analysiert.'}
                </p>
                <button className="secondary" onClick={() => onOpen({ name: 'review', gameId: lastGame.id })}><Icon name="review" /> Ansehen</button>
              </div>
            </>
          ) : (
            <div>
              <span className="zz-eyebrow">Partien</span>
              <h2 style={{ marginTop: 6 }}>Hol deine chess.com-Partien</h2>
              <p className="muted">Aus deinen eigenen Fehlern entstehen die wertvollsten Trainingskarten.</p>
              <button className="secondary" onClick={() => onOpen({ name: 'home' })}><span className="emo">📥</span> Partien importieren</button>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function Ring({ value, total }: { value: number; total: number }) {
  const r = 70
  const c = 2 * Math.PI * r
  const done = value >= total
  return (
    <div className="zz-ring">
      <svg width="168" height="168" viewBox="0 0 168 168">
        <circle className="zz-ring__track" cx="84" cy="84" r={r} strokeWidth="14" />
        <circle className={`zz-ring__fill ${done ? 'zz-ring__fill--done' : ''}`} cx="84" cy="84" r={r} strokeWidth="14" strokeDasharray={c} strokeDashoffset={c * (1 - value / total)} />
      </svg>
      <div className="zz-ring__label">
        <div className="zz-ring__value">{value}</div>
        <div className="zz-ring__unit">von {total}</div>
      </div>
    </div>
  )
}

function lastFen(pgn: string): string {
  const m = pgn.match(/\[CurrentPosition "([^"]+)"\]/)
  return m ? m[1] : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
}
