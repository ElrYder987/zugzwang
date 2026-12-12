// Übersicht: Import, Rating-Verlauf, Schwächenprofil und Partienliste.
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import type { View } from '../App'
import { KIND_TEXT, type MistakeKind } from '../lib/analyze'
import { db, getSetting, setSetting } from '../lib/db'
import { subscribeSync, type SyncState } from '../lib/autosync'
import { analyzePending, importGames, type AnalyzeProgress } from '../lib/pipeline'
import { cardQueue, NEW_PER_DAY } from '../lib/cardqueue'
import { PgnPaste } from '../components/PgnPaste'

const DEFAULT_USER = 'ElrYder'

export function Dashboard({ onOpen }: { onOpen: (v: View) => void }) {
  const games = useLiveQuery(() => db.games.orderBy('endTime').reverse().toArray(), [])
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const [username, setUsername] = useState(DEFAULT_USER)
  const [months, setMonths] = useState(3)
  const [status, setStatus] = useState<string | null>(null)
  const [progress, setProgress] = useState<AnalyzeProgress | null>(null)
  const [busy, setBusy] = useState(false)
  const stop = useRef(false)

  const [bg, setBg] = useState<SyncState>({ phase: 'idle' })
  useEffect(() => {
    getSetting('username').then((u) => u && setUsername(u))
    return subscribeSync(setBg)
  }, [])

  const run = async () => {
    setBusy(true)
    stop.current = false
    try {
      await setSetting('username', username)
      setStatus('Lade Partien von chess.com …')
      const fresh = await importGames(username, months, (d, t) => setStatus(`Lade Monat ${d} von ${t} …`))
      await setSetting('lastSync', String(Date.now()))
      setStatus(`${fresh} neue Partien geladen. Analysiere …`)
      const n = await analyzePending(setProgress, () => stop.current)
      setStatus(`${n} Partien analysiert.`)
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e))
    } finally {
      setProgress(null)
      setBusy(false)
    }
  }

  const rapid = (games ?? []).filter((g) => g.timeClass === 'rapid' && g.rating > 0 && !g.id.startsWith('pgn-')).slice().reverse()
  const queue = cardQueue(cards ?? [])
  const dueCount = queue.due.length
  const analyzed = (games ?? []).filter((g) => g.analysis)
  const kinds = countKinds(cards ?? [])
  const avgAcc = analyzed.length ? analyzed.reduce((s, g) => s + g.analysis!.accuracy, 0) / analyzed.length : null
  const blundersPerGame = analyzed.length ? analyzed.reduce((s, g) => s + g.analysis!.counts.blunder, 0) / analyzed.length : null

  return (
    <div className="dashboard">
      <section className="panel hero">
        <div>
          <h1>Meine Partien</h1>
          <p>{dueCount ? `Aus deinen Partien warten heute ${dueCount} Stellungen, in denen du einen Fehler gemacht hast.${queue.waiting ? ` ${queue.waiting} weitere kommen später dran (höchstens ${NEW_PER_DAY} neue am Tag).` : ''}` : 'Heute ist nichts zu wiederholen. Hol neue Partien von chess.com oder spiel eine Partie.'}</p>
        </div>
        <div className="row">
          {dueCount > 0 && <button className="primary big-btn" onClick={() => onOpen({ name: 'train' })}>Fehler üben</button>}
          <button className="link" onClick={() => onOpen({ name: 'stats' })}>Statistik</button>
          <button className="link" onClick={() => onOpen({ name: 'mine' })}>Stellungen weiterspielen</button>
          <button className="link" onClick={() => onOpen({ name: 'board' })}>Analysebrett</button>
        </div>
      </section>

      <section className="panel">
        <h2>Partien von chess.com</h2>
        <div className="row">
          <input value={username} onChange={(e) => setUsername(e.target.value)} aria-label="chess.com-Benutzername" />
          <select value={months} onChange={(e) => setMonths(Number(e.target.value))} aria-label="Zeitraum">
            <option value={1}>letzter Monat</option>
            <option value={3}>letzte 3 Monate</option>
            <option value={12}>letztes Jahr</option>
          </select>
          <button className="secondary" disabled={busy} onClick={run}>Importieren und analysieren</button>
          {busy && <button className="secondary" onClick={() => (stop.current = true)}>Anhalten</button>}
        </div>
        {status && <p className="muted">{status}</p>}
        {!busy && !status && <p className="muted">Neue Partien holt die App automatisch, sobald du sie öffnest, und analysiert sie im Hintergrund. Den Knopf brauchst du nur für ältere Partien.</p>}
        <PgnPaste username={username} onProgress={setProgress} onDone={setStatus} />
        {!progress && bg.phase === 'analyze' && bg.progress && (
          <div className="progress">
            <div className="progress-bar" style={{ width: `${(100 * (bg.progress.game - 1 + bg.progress.position / bg.progress.positions)) / bg.progress.games}%` }} />
            <span>Im Hintergrund: Partie {bg.progress.game} von {bg.progress.games}</span>
          </div>
        )}
        {progress && (
          <div className="progress">
            <div className="progress-bar" style={{ width: `${(100 * (progress.game - 1 + progress.position / progress.positions)) / progress.games}%` }} />
            <span>Partie {progress.game} von {progress.games}</span>
          </div>
        )}
      </section>

      <div className="grid2">
        <section className="panel">
          <h2>Rapid-Verlauf</h2>
          <RatingChart points={rapid.map((g) => ({ t: g.endTime, r: g.rating }))} />
          <div className="stats">
            <Stat label="Aktuell" value={rapid.at(-1)?.rating ?? '–'} />
            <Stat label="Genauigkeit Ø" value={avgAcc === null ? '–' : avgAcc.toFixed(1)} />
            <Stat label="Blunder pro Partie" value={blundersPerGame === null ? '–' : blundersPerGame.toFixed(1)} />
          </div>
        </section>
        <section className="panel">
          <h2>Deine häufigsten Fehler</h2>
          {kinds.length ? (
            <ul className="bars">
              {kinds.map(([k, n]) => (
                <li key={k}>
                  <span>{KIND_TEXT[k]}</span>
                  <div className="bar"><div style={{ width: `${(100 * n) / kinds[0][1]}%` }} /></div>
                  <span>{n}</span>
                </li>
              ))}
            </ul>
          ) : <p className="muted">Erscheint nach der ersten Analyse.</p>}
        </section>
      </div>

      <section className="panel">
        <h2>Partien</h2>
        {!games?.length ? <p className="muted">Noch keine Partien. Gib oben deinen chess.com-Namen ein und hol sie.</p> : (
        <table className="games">
          <thead><tr><th>Datum</th><th>Gegner</th><th>Ergebnis</th><th>Genauigkeit</th><th>Blunder</th><th /></tr></thead>
          <tbody>
            {(games ?? []).slice(0, 50).map((g) => (
              <tr key={g.id}>
                <td>{new Date(g.endTime * 1000).toLocaleDateString('de-DE')}</td>
                <td>{g.opponent}{g.opponentRating ? ` (${g.opponentRating})` : ''}</td>
                <td className={g.result}>{g.result === 'win' ? 'Sieg' : g.result === 'loss' ? 'Niederlage' : 'Remis'}</td>
                <td>{g.analysis ? g.analysis.accuracy.toFixed(1) : '…'}</td>
                <td>{g.analysis ? g.analysis.counts.blunder : '…'}</td>
                <td>{g.analysis && <button className="link" onClick={() => onOpen({ name: 'review', gameId: g.id })}>Analyse</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        )}
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className="stat"><span className="big">{value}</span><span className="muted">{label}</span></div>
}

function countKinds(cards: { kind: MistakeKind }[]): [MistakeKind, number][] {
  const m = new Map<MistakeKind, number>()
  for (const c of cards) m.set(c.kind, (m.get(c.kind) ?? 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1])
}

function RatingChart({ points }: { points: { t: number; r: number }[] }) {
  if (points.length < 2) return <p className="muted">Noch zu wenige Rapid-Partien.</p>
  const W = 600, H = 160, pad = 28
  const rs = points.map((p) => p.r)
  const lo = Math.floor((Math.min(...rs) - 20) / 50) * 50
  const hi = Math.ceil((Math.max(...rs) + 20) / 50) * 50
  const x = (i: number) => pad + (i / (points.length - 1)) * (W - pad - 8)
  const y = (r: number) => 8 + (1 - (r - lo) / (hi - lo)) * (H - 24)
  const ticks = [lo, (lo + hi) / 2, hi]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ratingchart" role="img" aria-label="Rapid-Rating über die Zeit">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad} x2={W - 8} y1={y(t)} y2={y(t)} stroke="#444" />
          <text x={pad - 4} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#aaa">{t}</text>
        </g>
      ))}
      <polyline fill="none" stroke="#81b64c" strokeWidth="2" points={points.map((p, i) => `${x(i)},${y(p.r)}`).join(' ')} />
    </svg>
  )
}
