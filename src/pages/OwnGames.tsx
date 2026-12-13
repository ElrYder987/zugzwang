// Stellungen weiterspielen: Gewinnstellungen verwerten, schlechtere Stellungen halten, Patzer erkennen.
import { useLiveQuery } from 'dexie-react-hooks'
import { sanShow } from '../lib/explain'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { View } from '../App'
import { Board } from '../components/Board'
import { MiniBoard } from '../components/MiniBoard'
import { ToMove } from '../components/ToMove'
import { PlayVsEngine, type Culprit, type PlayControl, type PlayResult } from '../components/PlayVsEngine'
import { db, getSetting, setSetting, type StoredGame } from '../lib/db'
import { findBlunderSpots, findScenarios, type BlunderSpot, type Scenario } from '../lib/fromgames'
import { PlayActions, PlayFeedback } from '../components/PlayFeedback'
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
  const order = (list: Scenario[]) => [...list].sort((x, y) => (results[x.id]?.solved ? 1 : 0) - (results[y.id]?.solved ? 1 : 0))
  return <Overview convert={order(scenarios.filter((s) => s.kind === 'convert'))} hold={order(scenarios.filter((s) => s.kind === 'hold'))} spots={spots} results={results} onPlay={setActive} onSpot={() => setSpot(spots[0])} />
}

const TAB_TEXT = {
  convert: { title: 'Vorteil verwerten', goal: 'Du standst klar auf Gewinn und hast nicht gewonnen. Spiel gegen Stockfish weiter, bis der Vorteil entscheidend ist.', tip: 'Tausche Figuren, wenn du vorne liegst, und sichere deinen King.' },
  hold: { title: 'Verteidigen', goal: 'Du standst schlechter, aber noch nicht verloren. Halte 15 Züge durch, ohne dass die Stellung kippt.', tip: 'Aktive Figuren und Ruhe sind wichtiger als Hoffnungs-Checks.' },
}

function Overview({ convert, hold, spots, results, onPlay, onSpot }: {
  convert: Scenario[]; hold: Scenario[]; spots: BlunderSpot[]; results: Results; onPlay: (s: Scenario) => void; onSpot: () => void
}) {
  const [tab, setTab] = useState<'convert' | 'hold' | 'spot'>(convert.length ? 'convert' : hold.length ? 'hold' : 'spot')
  const [pick, setPick] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const list = tab === 'convert' ? convert : tab === 'hold' ? hold : []
  const sel = list.find((s) => s.id === pick) ?? list[0]
  const solved = list.filter((s) => results[s.id]?.solved).length
  const side = (fen: string) => (fen.split(' ')[1] === 'w' ? 'white' : 'black') as 'white' | 'black'
  const spot = spots[0]
  const shown = all ? list : list.slice(0, 6)
  const switchTab = (t: typeof tab) => { setTab(t); setPick(null); setAll(false) }

  return (
    <div className="train train--preview">
      <div className="train-board">
        {tab !== 'spot' && sel ? (
          <Board fen={sel.fen} orientation={side(sel.fen)} />
        ) : spot ? (
          <Board fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" orientation={spot.color} />
        ) : (
          <Board fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" orientation="white" />
        )}
      </div>
      <aside className="panel train-side og-side">
        <h1 className="og-title">Stellungen weiterspielen</h1>
        <div className="og-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'convert'} className={tab === 'convert' ? 'on' : ''} onClick={() => switchTab('convert')}>Verwerten <small>{convert.length}</small></button>
          <button role="tab" aria-selected={tab === 'hold'} className={tab === 'hold' ? 'on' : ''} onClick={() => switchTab('hold')}>Verteidigen <small>{hold.length}</small></button>
          <button role="tab" aria-selected={tab === 'spot'} className={tab === 'spot' ? 'on' : ''} onClick={() => switchTab('spot')}>Fehler finden</button>
        </div>

        {tab === 'spot' ? (
          <div className="og-body">
            <p>Ein Ausschnitt deiner Partie läuft ab. Drück auf Stopp, sobald du den Patzer siehst.</p>
            <p className="muted">So lernst du, gefährliche Momente in Echtzeit zu spüren. {spots.length} Ausschnitte aus deinen Partien.</p>
            <button className="primary big-btn og-go" disabled={!spots.length} onClick={onSpot}>Starten</button>
          </div>
        ) : !sel ? (
          <div className="og-body"><p className="muted">Keine gefunden. Entweder klappt das schon, oder es sind noch zu wenige Partien analysiert.</p></div>
        ) : (
          <div className="og-body">
            <div className="og-progress"><span><b>{solved}</b> von {list.length} geschafft</span><span className="og-bar"><i style={{ width: `${(100 * solved) / list.length}%` }} /></span></div>
            <p>{TAB_TEXT[tab].goal}</p>
            <div className="og-current">
              <b>gegen {sel.opponent}</b>
              <small>{fmtDate(sel.date)} · Gewinnchance {Math.round(sel.win)} % · du spielst {side(sel.fen) === 'white' ? 'Weiß' : 'Schwarz'}</small>
            </div>
            <button className="primary big-btn og-go" onClick={() => onPlay(sel)}>Starten</button>
            <p className="muted og-tip">Tipp: {TAB_TEXT[tab].tip}</p>
            <h3 className="og-sub">Weitere Stellungen</h3>
            <ol className="og-list">
              {shown.map((s) => {
                const r = results[s.id]
                return (
                  <li key={s.id}>
                    <button className={`og-row ${s.id === sel.id ? 'on' : ''} ${r?.solved ? 'done' : ''}`} onClick={() => setPick(s.id)}>
                      <MiniBoard fen={s.fen} flip={side(s.fen) === 'black'} />
                      <span>
                        <b>gegen {s.opponent}</b>
                        <small>{fmtDate(s.date)} · {Math.round(s.win)} %</small>
                      </span>
                      {r?.solved ? <em className="og-ok">✓</em> : r ? <em>{r.tries}×</em> : null}
                    </button>
                  </li>
                )
              })}
            </ol>
            {list.length > 6 && <button className="link" onClick={() => setAll((x) => !x)}>{all ? 'Weniger anzeigen' : `Alle ${list.length} anzeigen`}</button>}
          </div>
        )}
      </aside>
    </div>
  )
}

function ScenarioPlay({ s, onBack }: { s: Scenario; onBack: () => void }) {
  const [result, setResult] = useState<PlayResult | null>(null)
  const [retry, setRetry] = useState<Culprit | null>(null)
  const [attempt, setAttempt] = useState(0)
  const control = useRef<PlayControl>(null)
  const maxMoves = s.kind === 'convert' ? 20 : 15
  return (
    <div className="train">
      <div className="train-board">
        <PlayVsEngine key={attempt} control={control} fen={s.fen} goal={s.kind} maxMoves={maxMoves} depth={14} onResult={async (r) => {
          setResult(r)
          setRetry(null)
          await saveResult(s.id, r.state === 'success')
          if (r.state === 'success') await addXp(40)
        }} />
      </div>
      <aside className="panel train-side og-side">
        <button className="link sp-back" onClick={onBack}>← Stellungen weiterspielen</button>
        <ToMove color={s.fen.split(' ')[1] === 'w' ? 'white' : 'black'} task={s.kind === 'convert' ? 'Verwerte deinen Vorteil' : 'Halte die Stellung'} state={result ? (result.state === 'success' ? 'good' : 'bad') : null} />
        <p className="muted pz-meta">gegen {s.opponent} · {fmtDate(s.date)}</p>
        <p className="op-idea tr-story">{s.story} {s.kind === 'convert' ? `Ziel: in höchstens ${maxMoves} Zügen einen entscheidenden Vorteil (etwa eine Figur mehr) herausholen, ohne dass Stockfish zurückkommt.` : `Ziel: ${maxMoves} Züge überstehen, ohne dass die Stellung verloren ist.`}</p>
        <PlayFeedback result={result} retry={retry} />
        <PlayActions result={result} onTakeBack={() => { setRetry(result?.culprit ?? null); setResult(null); control.current?.takeBack() }} onRestart={() => { setResult(null); setRetry(null); setAttempt((n) => n + 1) }} />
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
  const list = moves.slice(spot.startPly, shown).map((m) => (m.ply % 2 === 0 ? `${m.ply / 2 + 1}. ${sanShow(m.san)}` : sanShow(m.san))).join(' ')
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
            <p>{correct ? 'Genau erkannt!' : stopped === null ? 'Durchgelaufen, ohne zu stoppen.' : stopped <= spot.blunderPly ? 'Zu früh gestoppt.' : 'Zu spät gestoppt.'} Der Patzer war {sanShow(blunder.san)} (rot). {blunder.bestSan ? `Besser war ${sanShow(blunder.bestSan)} (grün).` : ''}</p>
            <button className="primary" onClick={onBack}>Weiter</button>
          </div>
        )}
      </aside>
    </div>
  )
}
