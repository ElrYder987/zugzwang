// Statistik: Was deine Partien über dein Spiel verraten.
import { useLiveQuery } from 'dexie-react-hooks'
import type { View } from '../App'
import { db } from '../lib/db'
import { formatSec } from '../lib/insights'
import { computeStats, scorePct, statTips, type EndReason, type Tally } from '../lib/stats'

const PHASE_NAMES = { opening: 'Eröffnung', middlegame: 'Mittelspiel', endgame: 'Endspiel' } as const
const END_NAMES: Record<EndReason, string> = { matt: 'Matt', aufgabe: 'Aufgabe', zeit: 'Zeit', remis: 'Remis', sonstiges: 'Sonstiges' }

function Wdl({ t }: { t: Tally }) {
  if (!t.games) return <span className="muted">keine Partien</span>
  return (
    <div className="wdl" title={`${t.win} Siege, ${t.draw} Remis, ${t.loss} Niederlagen`}>
      <span className="w" style={{ flexGrow: t.win }}>{t.win || ''}</span>
      <span className="d" style={{ flexGrow: t.draw }}>{t.draw || ''}</span>
      <span className="l" style={{ flexGrow: t.loss }}>{t.loss || ''}</span>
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
          <p className="muted">{s.all.games} Partien, davon {s.analyzed} analysiert. Punkte: {scorePct(s.all)} %.</p>
        </div>
        <div style={{ minWidth: 260, flex: '0 1 360px' }}><Wdl t={s.all} /></div>
      </section>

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

      {s.phases && (
        <section className="panel">
          <h2>Genauigkeit nach Phase</h2>
          <div className="phase-rows">
            {(Object.keys(PHASE_NAMES) as (keyof typeof PHASE_NAMES)[]).map((k) => {
              const p = s.phases![k]
              const sec = s.avgMoveSec?.[k]
              return (
                <div key={k} className="phase-row">
                  <strong>{PHASE_NAMES[k]}</strong>
                  <div className="bar"><div style={{ width: `${p.accuracy}%` }} /></div>
                  <span className="mono">{p.moves ? `${Math.round(p.accuracy)} %` : '–'}</span>
                  <span className="muted">{p.blunders} Blunder · {p.mistakes} Fehler{sec != null ? ` · Ø ${formatSec(sec)} pro Zug` : ''}</span>
                </div>
              )
            })}
          </div>
          {s.badMoves > 0 && <p className="muted">{s.fastBadMoves} von {s.badMoves} Fehlern und Blundern hast du in unter 5 Sekunden gespielt.</p>}
        </section>
      )}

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
