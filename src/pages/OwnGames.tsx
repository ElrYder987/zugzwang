// Stellungen weiterspielen: Gewinnstellungen verwerten, schlechtere Stellungen halten, Patzer erkennen.
import { useLiveQuery } from 'dexie-react-hooks'
import { sanDe } from '../lib/explain'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { View } from '../App'
import { Board } from '../components/Board'
import { PlayVsEngine } from '../components/PlayVsEngine'
import { db, getSetting, setSetting, type StoredGame } from '../lib/db'
import { findBlunderSpots, findScenarios, type BlunderSpot, type Scenario } from '../lib/fromgames'
import type { GoalCheck } from '../lib/goals'
import { addXp, signalWrong } from '../lib/progress'

type Results = Record<string, { tries: number; solved: number }>
const fmtDate = (t: number) => new Date(t * 1000).toLocaleDateString('de-DE')

async function getResults(): Promise<Results> {
  const raw = await getSetting('scenarioResults')
  return raw ? JSON.parse(raw) : {}
}
async function saveResult(id: string, solved: boolean): Promise<Results> {
  const r = await getResults()
  const e = (r[id] ??= { tries: 0, solved: 0 })
  e.tries++
  if (solved) e.solved++
  await setSetting('scenarioResults', JSON.stringify(r))
  return r
}

export function OwnGames({ onOpen }: { onOpen: (v: View) => void }) {
  const games = useLiveQuery(() => db.games.toArray(), [])
  const [results, setResults] = useState<Results>({})
  const [active, setActive] = useState<Scenario | null>(null)
  const [spot, setSpot] = useState<BlunderSpot | null>(null)
  useEffect(() => { getResults().then(setResults) }, [active, spot])
  const scenarios = useMemo(() => findScenarios(games ?? []), [games])
  const spots = useMemo(() => findBlunderSpots(games ?? []).sort(() => Math.random() - 0.5), [games])

  if (!games) return <p className="muted">Lade Partien …</p>
  if (active) return <ScenarioPlay s={active} onBack={() => setActive(null)} />
  if (spot) return <SpotTheBlunder spot={spot} game={games.find((g) => g.id === spot.gameId)!} onBack={() => setSpot(null)} />
  if (!games.some((g) => g.analysis)) {
    return (
      <div className="panel center">
        <h2>Noch keine analysierten Partien</h2>
        <p className="muted">Sobald deine chess.com-Partien analysiert sind, entstehen hier Übungen aus deinen eigenen Stellungen.</p>
        <button className="primary" onClick={() => onOpen({ name: 'home' })}>Zu den Partien</button>
      </div>
    )
  }
  // Noch nicht gemeisterte zuerst
  const order = (list: Scenario[]) => [...list].sort((a, b) => (results[a.id]?.solved ? 1 : 0) - (results[b.id]?.solved ? 1 : 0))
  const convert = order(scenarios.filter((s) => s.kind === 'convert'))
  const hold = order(scenarios.filter((s) => s.kind === 'hold'))

  const Card = ({ s }: { s: Scenario }) => {
    const r = results[s.id]
    return (
      <button className={`tile ${r?.solved ? 'done' : ''}`} onClick={() => setActive(s)}>
        <span className="badge">{r ? (r.solved ? 'geschafft' : `${r.tries} Versuch${r.tries > 1 ? 'e' : ''}`) : 'neu'}</span>
        <strong>gegen {s.opponent}</strong>
        <span className="muted">{fmtDate(s.date)} · Gewinnchance {Math.round(s.win)} %</span>
      </button>
    )
  }

  return (
    <div>
      <section className="panel hero">
        <div>
          <span className="eyebrow">Partien</span>
          <h1>Stellungen weiterspielen</h1>
          <p className="muted">Puzzles kannst du schon gut. In der Partie gehen dir aber Vorteile verloren, und schlechtere Stellungen kippen. Hier übst du genau das, und zwar mit Stellungen aus deinen eigenen chess.com-Partien.</p>
        </div>
      </section>
      <section className="panel">
        <h2>Vorteil verwerten <span className="muted">· {convert.length}</span></h2>
        <p className="muted">Du standst klar auf Gewinn und hast nicht gewonnen. Spiel die Stellung gegen Stockfish so weiter, dass der Vorteil entscheidend wird. Tipp: Tausche Figuren, wenn du vorne liegst, sichere deinen König und mach vor jedem Zug den Blunder-Check.</p>
        <div className="tiles">{convert.slice(0, 12).map((s) => <Card key={s.id} s={s} />)}</div>
        {!convert.length && <p className="muted">Keine gefunden. Entweder verwertest du deine Vorteile schon, oder es sind noch zu wenige Partien analysiert.</p>}
      </section>
      <section className="panel">
        <h2>Verteidigen <span className="muted">· {hold.length}</span></h2>
        <p className="muted">Du standst schlechter, aber noch nicht verloren. Halte 15 Züge durch, ohne dass die Stellung kippt. Aktive Figuren und Ruhe sind wichtiger als Hoffnungsschachs.</p>
        <div className="tiles">{hold.slice(0, 12).map((s) => <Card key={s.id} s={s} />)}</div>
      </section>
      <section className="panel">
        <h2>Fehler finden <span className="muted">· {spots.length}</span></h2>
        <p className="muted">Ein Ausschnitt deiner Partie läuft ab. Drück auf Stopp, sobald du den Patzer siehst. So lernst du, die gefährlichen Momente in Echtzeit zu spüren.</p>
        <button className="primary" disabled={!spots.length} onClick={() => setSpot(spots[0])}>Starten</button>
      </section>
    </div>
  )
}

function ScenarioPlay({ s, onBack }: { s: Scenario; onBack: () => void }) {
  const [result, setResult] = useState<GoalCheck | null>(null)
  const [attempt, setAttempt] = useState(0)
  const maxMoves = s.kind === 'convert' ? 20 : 15
  return (
    <div className="train">
      <div className="train-board">
        <PlayVsEngine key={attempt} fen={s.fen} goal={s.kind} maxMoves={maxMoves} depth={14} onResult={async (r) => {
          setResult(r)
          await saveResult(s.id, r.state === 'success')
          if (r.state === 'success') await addXp(40)
        }} />
      </div>
      <aside className="panel train-side">
        <button className="link" onClick={onBack}>← Stellungen weiterspielen</button>
        <p className="muted">gegen {s.opponent} · {fmtDate(s.date)}</p>
        <h2>{s.kind === 'convert' ? 'Verwerte deinen Vorteil' : 'Halte die Stellung'}</h2>
        <p>{s.story} {s.kind === 'convert' ? `Ziel: in höchstens ${maxMoves} Zügen einen entscheidenden Vorteil (etwa eine Figur mehr) herausholen, ohne dass Stockfish zurückkommt.` : `Ziel: ${maxMoves} Züge überstehen, ohne dass die Stellung verloren ist.`}</p>
        {result && (
          <div className={`feedback ${result.state === 'success' ? 'good' : 'bad'}`}>
            <p>{result.reason}</p>
          </div>
        )}
        <div className="row"><button className="secondary" onClick={() => { setResult(null); setAttempt((n) => n + 1) }}>Neu starten</button></div>
      </aside>
    </div>
  )
}

function SpotTheBlunder({ spot, game, onBack }: { spot: BlunderSpot; game: StoredGame; onBack: () => void }) {
  const moves = game.analysis!.moves
  const [shown, setShown] = useState(spot.startPly) // Anzahl gezeigter Halbzüge ab Partiebeginn
  const [stopped, setStopped] = useState<number | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const end = Math.min(moves.length, spot.blunderPly + 3)
  useEffect(() => {
    if (stopped !== null || shown >= end) return
    timer.current = window.setTimeout(() => setShown((n) => n + 1), shown === spot.startPly ? 1500 : 1700)
    return () => window.clearTimeout(timer.current)
  }, [shown, stopped, end, spot.startPly])
  const finished = stopped !== null || shown >= end
  const fen = shown === 0 ? moves[0].fenBefore : moves[shown - 1].fenAfter
  const lastMove = shown > 0 ? [moves[shown - 1].from, moves[shown - 1].to] as [string, string] : null
  const blunder = moves[spot.blunderPly]
  const correct = stopped === spot.blunderPly + 1
  const stop = async () => {
    setStopped(shown)
    if (shown === spot.blunderPly + 1) await addXp(15)
    else signalWrong()
  }
  const arrows = finished && blunder.bestUci ? [{ from: blunder.bestUci.slice(0, 2), to: blunder.bestUci.slice(2, 4), color: 'green' as const }, { from: blunder.from, to: blunder.to, color: 'red' as const }] : []
  const list = moves.slice(spot.startPly, shown).map((m) => (m.ply % 2 === 0 ? `${m.ply / 2 + 1}. ${sanDe(m.san)}` : sanDe(m.san))).join(' ')
  return (
    <div className="train">
      <div className="train-board">
        <Board fen={finished ? blunder.fenBefore : fen} orientation={spot.color} lastMove={finished ? null : lastMove} arrows={arrows} />
      </div>
      <aside className="panel train-side">
        <button className="link" onClick={onBack}>← Stellungen weiterspielen</button>
        <p className="muted">gegen {spot.opponent}</p>
        <h2>Drück Stopp beim Patzer</h2>
        <p className="blind-moves">{list || '…'}</p>
        {!finished && <button className="primary big-btn" onClick={stop}>Stopp! Das war ein Fehler</button>}
        {finished && (
          <div className={`feedback ${correct ? 'good' : 'bad'}`}>
            <p>{correct ? 'Genau erkannt!' : stopped === null ? 'Durchgelaufen, ohne zu stoppen.' : stopped <= spot.blunderPly ? 'Zu früh gestoppt.' : 'Zu spät gestoppt.'} Der Patzer war {sanDe(blunder.san)} (rot). {blunder.bestSan ? `Besser war ${sanDe(blunder.bestSan)} (grün).` : ''}</p>
            <button className="primary" onClick={onBack}>Weiter</button>
          </div>
        )}
      </aside>
    </div>
  )
}
