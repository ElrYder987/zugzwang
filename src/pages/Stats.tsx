// Statistik: Was deine Partien über dein Spiel verraten.
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import type { View } from '../App'
import { db, getSetting, setSetting } from '../lib/db'
import { getPuzzleStats } from '../lib/puzzles'
import { computeSkills, defaultGoal, forecast, weakest, type Skill } from '../lib/skills'
import { getProgress } from '../lib/progress'
import { BlunderTrend } from '../components/BlunderTrend'
import { focusFollowUp, weekFocus, weekRange, weekReview, type WeekFocus } from '../lib/week'
import { computeStats, scorePct, statTips, type EndReason, type Tally } from '../lib/stats'

const END_NAMES: Record<EndReason, string> = { matt: 'Checkmate', aufgabe: 'Aufgabe', zeit: 'Zeit', remis: 'Draw', sonstiges: 'Sonstiges' }

function Wdl({ t }: { t: Tally }) {
  if (!t.games) return <span className="muted">keine Partien</span>
  return (
    <div className="wdl-wrap">
      <div className="wdl" title={`${t.win} Siege, ${t.draw} Draw, ${t.loss} Niederlagen`}>
        <span className="w" style={{ flexGrow: t.win }} />
        <span className="d" style={{ flexGrow: t.draw }} />
        <span className="l" style={{ flexGrow: t.loss }} />
      </div>
      <div className="wdl-legend"><span className="w"><b>{t.win}</b> Siege</span><span className="d"><b>{t.draw}</b> Draw</span><span className="l"><b>{t.loss}</b> Niederlagen</span></div>
    </div>
  )
}

function Sparkline({ points }: { points: { t: number; r: number }[] }) {
  if (points.length < 2) return null
  const w = 600, h = 120, pad = 6
  const rs = points.map((p) => p.r)
  const min = Math.min(...rs), max = Math.max(...rs)
  const x = (i: number) => pad + (i * (w - 2 * pad)) / (points.length - 1)
  const y = (r: number) => h - pad - ((r - min) * (h - 2 * pad)) / Math.max(1, max - min)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.r).toFixed(1)}`).join(' ')
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={`Rating von ${points[0].r} auf ${points[points.length - 1].r}`}>
      <path d={d} fill="none" stroke="var(--accent, #f5b83d)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

export function Stats({ onOpen }: { onOpen: (v: View) => void }) {
  const games = useLiveQuery(() => db.games.toArray(), [])
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const [puzzle, setPuzzle] = useState<{ rating: number; played: number } | null>(null)
  const [goal, setGoal] = useState<number | null>(null)
  const [days, setDays] = useState<Record<string, number>>({})
  useEffect(() => {
    getPuzzleStats().then((p) => setPuzzle({ rating: p.rating, played: p.played }))
    getSetting('eloGoal').then((g) => setGoal(g ? Number(g) : null))
    getProgress().then((p) => setDays(p.days))
  }, [])
  if (!games) return <p className="muted">Lade Partien …</p>
  if (!games.length) {
    return (
      <div className="panel center">
        <h2>Noch keine Partien</h2>
        <p className="muted">Importiere deine chess.com-Partien, dann siehst du hier, wo du Punkte liegen lässt.</p>
        <button className="primary" onClick={() => onOpen({ name: 'home' })}>Partien importieren</button>
      </div>
    )
  }
  const s = computeStats(games)
  const tips = statTips(s)
  const first = s.ratings[0]?.r
  const last = s.ratings[s.ratings.length - 1]?.r
  return (
    <div className="stats-page">
      <section className="panel hero">
        <div>
          <button className="link" onClick={() => onOpen({ name: 'home' })}>← Partien</button>
          <h1>Deine Statistik</h1>
          <p className="muted">{s.all.games} {s.all.games === 1 ? 'Partie' : 'Partien'}, davon {s.analyzed} analysiert. Punkte: {scorePct(s.all)} %.</p>
        </div>
        <div style={{ minWidth: 260, flex: '0 1 360px' }}><Wdl t={s.all} /></div>
      </section>

      <WeekPanel lines={withFollowUp(weekReview(games, days).lines, focusFollowUp(games, cards ?? []))} focus={weekFocus(games, cards ?? [])} onOpen={onOpen} />

      {puzzle && <SkillProfile skills={computeSkills(games, puzzle.rating, puzzle.played)} onOpen={onOpen} />}

      {s.ratings.length > 0 && (
        <GoalPanel
          ratings={s.ratings}
          goal={goal ?? defaultGoal(s.ratings[s.ratings.length - 1].r)}
          puzzleRating={puzzle && puzzle.played >= 20 ? puzzle.rating : null}
          onGoal={(g) => { setGoal(g); void setSetting('eloGoal', String(g)) }}
        />
      )}

      {tips.length > 0 && (
        <section className="panel">
          <h2>Was die Zahlen sagen</h2>
          <ul className="tips">{tips.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
      )}

      <div className="grid2">
        <section className="panel">
          <h2>Rating-Verlauf</h2>
          {s.ratings.length >= 2 ? (
            <>
              <Sparkline points={s.ratings} />
              <p className="muted">Von {first} auf {last} ({last - first >= 0 ? '+' : ''}{last - first}) in {s.ratings.length} Partien.</p>
            </>
          ) : <p className="muted">Zu wenige Partien für einen Verlauf.</p>}
        </section>
        <section className="panel">
          <h2>Nach Farbe</h2>
          <p className="muted">Weiß · {s.byColor.white.games} Partien · {scorePct(s.byColor.white)} %</p>
          <Wdl t={s.byColor.white} />
          <p className="muted" style={{ marginTop: 12 }}>Schwarz · {s.byColor.black.games} Partien · {scorePct(s.byColor.black)} %</p>
          <Wdl t={s.byColor.black} />
        </section>
      </div>


      <BlunderTrend games={games} />

      <div className="grid2">
        <section className="panel">
          <h2>So verlierst du</h2>
          <EndBars counts={s.lossesBy} total={s.all.loss} />
        </section>
        <section className="panel">
          <h2>So gewinnst du</h2>
          <EndBars counts={s.winsBy} total={s.all.win} />
        </section>
      </div>

      <section className="panel">
        <h2>Eröffnungen</h2>
        <table className="games">
          <thead><tr><th>Eröffnung</th><th>Farbe</th><th>Partien</th><th>Punkte</th><th style={{ width: '30%' }}>S / R / N</th></tr></thead>
          <tbody>
            {s.openings.slice(0, 15).map((o) => (
              <tr key={o.color + o.name}>
                <td>{o.name}</td>
                <td>{o.color === 'white' ? 'Weiß' : 'Schwarz'}</td>
                <td>{o.tally.games}</td>
                <td>{scorePct(o.tally)} %</td>
                <td><Wdl t={o.tally} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button className="secondary" style={{ marginTop: 12 }} onClick={() => onOpen({ name: 'openings' })}>Zu den Eröffnungen</button>
      </section>
    </div>
  )
}

function EndBars({ counts, total }: { counts: Record<EndReason, number>; total: number }) {
  if (!total) return <p className="muted">Noch keine.</p>
  return (
    <div className="phase-rows">
      {(Object.keys(END_NAMES) as EndReason[]).filter((k) => counts[k]).map((k) => (
        <div key={k} className="phase-row">
          <strong>{END_NAMES[k]}</strong>
          <div className="bar"><div style={{ width: `${(100 * counts[k]) / total}%` }} /></div>
          <span className="mono">{counts[k]}</span>
          <span />
        </div>
      ))}
    </div>
  )
}

function SkillProfile({ skills, onOpen }: { skills: Skill[]; onOpen: (v: View) => void }) {
  const weak = weakest(skills)
  const known = skills.filter((k) => k.score !== null)
  const strong = [...known].sort((a, b) => b.score! - a.score!)[0]
  return (
    <section className="panel skills">
      <h2>Deine Fähigkeiten</h2>
      <p className="muted">0 bis 100, aus deinen analysierten Partien und deiner Taktik-Wertung. Graue Zeilen brauchen noch mehr Partien.</p>
      <div className="skill-rows">
        {skills.map((k) => (
          <div key={k.id} className={`skill-row ${k.score === null ? 'na' : ''} ${weak?.id === k.id ? 'weak' : ''}`}>
            <span className="skill-name">{k.name}</span>
            <span className="skill-bar"><i style={{ width: `${k.score ?? 0}%` }} /></span>
            <span className="skill-val">{k.score ?? '–'}</span>
            <span className="skill-detail">{k.detail}</span>
          </div>
        ))}
      </div>
      {weak && (
        <div className="skill-next">
          <p>
            <strong>Am meisten bringt dir gerade: {weak.name}.</strong>{' '}
            {strong && strong.id !== weak.id ? `Am stärksten bist du bei ${strong.name}.` : ''}
          </p>
          <button className="primary" onClick={() => onOpen(weak.train)}>{weak.trainLabel} üben</button>
        </div>
      )}
    </section>
  )
}

function GoalPanel({ ratings, goal, puzzleRating, onGoal }: { ratings: { t: number; r: number }[]; goal: number; puzzleRating: number | null; onGoal: (g: number) => void }) {
  const f = forecast(ratings, goal)
  const start = ratings[0].r
  const progress = goal > start ? Math.max(0, Math.min(100, (100 * (f.current - start)) / (goal - start))) : 100
  const gap = puzzleRating !== null ? Math.round(puzzleRating - f.current) : null
  return (
    <section className="panel goal">
      <h2>Dein Ziel</h2>
      <div className="goal-row">
        <div className="zz-stat"><span className="zz-eyebrow">Jetzt</span><span className="zz-stat__v">{f.current}</span></div>
        <div className="goal-track"><i style={{ width: `${progress}%` }} /></div>
        <div className="zz-stat">
          <span className="zz-eyebrow">Ziel</span>
          <span className="zz-stat__v">{goal}</span>
          <span className="goal-edit">
            <button className="link" aria-label="Ziel senken" onClick={() => onGoal(Math.max(f.current + 50, goal - 50))}>−50</button>
            <button className="link" aria-label="Ziel erhöhen" onClick={() => onGoal(goal + 50)}>+50</button>
          </span>
        </div>
      </div>
      <p className="muted">
        {f.current >= goal
          ? 'Ziel erreicht. Setz dir ein neues.'
          : f.perMonth === null
            ? 'Für eine Hochrechnung brauche ich mindestens 8 Partien aus den letzten 60 Tagen.'
            : f.months !== null
              ? `Zuletzt ${f.perMonth >= 0 ? '+' : ''}${Math.round(f.perMonth)} pro Monat. In diesem Tempo erreichst du ${goal} in etwa ${f.months < 1 ? 'einem Monat' : `${Math.round(f.months)} Monaten`}.`
              : `Zuletzt ${Math.round(f.perMonth)} pro Monat, also gerade kein Aufwärtstrend. Die Fähigkeiten oben zeigen, wo du ansetzen kannst.`}
      </p>
      {gap !== null && gap > 250 && (
        <p>Deine Taktik-Wertung liegt {gap} Punkte über deiner Partie-Wertung. Du kennst die Muster also schon, siehst sie in der Partie aber nicht oder übersiehst die Drohung des Gegners. Genau dafür ist der Blunder-Check da.</p>
      )}
    </section>
  )
}

/** Die Fokus-Bilanz der Vorwoche kommt direkt unter die Partienbilanz. */
function withFollowUp(lines: string[], follow: { text: string } | null): string[] {
  return follow ? [lines[0], follow.text, ...lines.slice(1)] : lines
}

function WeekPanel({ lines, focus, onOpen }: { lines: string[]; focus: WeekFocus | null; onOpen: (v: View) => void }) {
  return (
    <section className="panel week">
      <h2>Deine Woche <span className="muted">· {weekRange()}</span></h2>
      <ul className="tips">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
      {focus && (
        <>
          <div className="og-current week-focus">
            <small>Fokus für die nächste Woche · {Math.round(focus.share * 100)} % deiner letzten Fehler</small>
            <b>{focus.text}</b>
            <button className="link" onClick={() => onOpen(focus.view)}>{focus.label} →</button>
          </div>
        </>
      )}
    </section>
  )
}
