// Partie-Review: Züge durchschalten, Bewertung jedes Zuges, Gewinnchancen-Balken.
import { createPortal } from 'react-dom'
import { sanShow } from '../lib/explain'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Board, type Arrow } from '../components/Board'
import { EvalBar } from '../components/EvalBar'
import { WinChart } from '../components/WinChart'
import { Icon } from '../components/Icon'
import { formatScore, playUci, uciToSan } from '../lib/analyze'
import { db } from '../lib/db'
import { formatSec, gameInsights } from '../lib/insights'
import { LABEL_ORDER, LABELS, type MoveLabel } from '../lib/labels'
import { getEngine } from '../lib/pipeline'
import { addXp, signalWrong } from '../lib/progress'
import { getLook } from '../lib/theme'
import type { Evaluation } from '../lib/uci'
import { negate, winPercent, type Score } from '../lib/winprob'

export function Review({ gameId, initialPly, onBack }: { gameId: string; initialPly?: number; onBack: () => void }) {
  const game = useLiveQuery(() => db.games.get(gameId), [gameId])
  const [ply, setPly] = useState(initialPly ?? -1) // -1 = Ausgangsstellung
  const [showBest, setShowBest] = useState(true)
  const [engineOn, setEngineOn] = useState(false)
  const [summary, setSummary] = useState(() => sessionStorage.getItem('zugzwang-summary') === gameId)
  const [lines, setLines] = useState<{ fen: string; ev: Evaluation } | null>(null)
  const [tab, setTab] = useState<'bericht' | 'analyse'>(initialPly !== undefined ? 'analyse' : 'bericht')
  const listRef = useRef<HTMLDivElement>(null)
  const wheelAt = useRef(0)
  const [retry, setRetry] = useState<{ ply: number; result: 'open' | 'good' | 'bad'; tried?: string; text?: string } | null>(null)
  const a = game?.analysis
  const moves = a?.moves ?? []
  const last = moves.length - 1

  const go = useCallback((p: number) => setPly(Math.max(-1, Math.min(last, p))), [last])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(ply - 1)
      else if (e.key === 'ArrowRight') go(ply + 1)
      else if (e.key === 'ArrowUp') go(-1)
      else if (e.key === 'ArrowDown') go(last)
      else return
      e.preventDefault()
      setTab('analyse')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, ply, last])

  const cur = ply >= 0 ? moves[ply] : null
  // Aktuellen Zug in der Zugliste sichtbar halten, ohne die Seite zu scrollen.
  useEffect(() => {
    const box = listRef.current
    const el = box?.querySelector<HTMLElement>(`[data-ply="${ply}"]`)
    if (!box || !el) { if (box && ply < 0) box.scrollTop = 0; return }
    const top = el.offsetTop - box.offsetTop
    if (top < box.scrollTop + 8 || top + el.offsetHeight > box.scrollTop + box.clientHeight - 8) {
      box.scrollTo({ top: top - box.clientHeight / 2 + el.offsetHeight / 2, behavior: 'smooth' })
    }
  }, [ply, tab, moves.length])
  const insights = useMemo(() => (a && game ? gameInsights(a, game.color, game.timeControl) : null), [a, game])
  const viewFen = cur ? cur.fenAfter : moves[0]?.fenBefore ?? null

  // Live-Engine: drei beste Varianten für die gezeigte Stellung.
  useEffect(() => {
    if (!engineOn || !viewFen) return
    let alive = true
    getEngine().evaluate(viewFen, 16, 3).then((ev) => { if (alive) setLines({ fen: viewFen, ev }) })
    return () => { alive = false }
  }, [engineOn, viewFen])
  const arrows = useMemo<Arrow[]>(() => {
    if (retry) return []
    if (!cur || !showBest || !cur.bestUci || cur.bestUci === cur.uci) return []
    if (['best', 'book', 'brilliant', 'great', 'excellent'].includes(cur.label)) return []
    return [{ from: cur.bestUci.slice(0, 2), to: cur.bestUci.slice(2, 4), color: 'green' }]
  }, [cur, showBest, retry])
  const badge = useMemo(() => (cur ? { square: cur.to, text: LABELS[cur.label].symbol, color: LABELS[cur.label].color } : null), [cur])
  const lastMove = useMemo<[string, string] | null>(() => (cur ? [cur.from, cur.to] : null), [cur])

  if (!game) return <p className="muted">Lade Partie …</p>
  if (!a) return <div className="panel"><p>Diese Partie ist noch nicht analysiert.</p><button onClick={onBack}>Zurück</button></div>

  const retrying = retry && retry.ply === ply && cur
  const fen = retrying ? (retry.tried ? playUci(cur.fenBefore, retry.tried)?.after ?? cur.fenBefore : cur.fenBefore) : cur ? cur.fenAfter : moves[0]?.fenBefore ?? 'start'
  const myColor = game.color
  const canRetry = cur && cur.color === myColor && ['mistake', 'blunder', 'miss', 'inaccuracy'].includes(cur.label)

  const tryMove = async (uci: string) => {
    if (!cur || !retrying || retry.result !== 'open') return
    const prev = ply > 0 ? moves[ply - 1].winWhite : 50
    const winBefore = cur.color === 'white' ? prev : 100 - prev
    setRetry({ ...retry, tried: uci, text: 'Stockfish prüft …' })
    let loss: number
    if (uci === cur.bestUci) loss = 0
    else {
      const after = playUci(cur.fenBefore, uci)?.after
      const ev = after ? await getEngine().evaluate(after, 14).catch(() => null) : null
      if (!ev) return setRetry({ ply, result: 'open' })
      loss = winBefore - (100 - winPercent(ev.score))
    }
    const san = sanShow(uciToSan(cur.fenBefore, uci) ?? uci)
    // Der Partiezug ist nie die Verbesserung, auch wenn die neue Rechnung ihn knapp milder sieht.
    if (uci === cur.uci) {
      signalWrong()
      setRetry({ ply, result: 'bad', tried: uci, text: `${san} hast du in der Partie gespielt. Such einen anderen Zug.` })
      return
    }
    if (loss < 6) {
      setRetry({ ply, result: 'good', tried: uci, text: `Richtig. ${san} hält die Stellung${uci === cur.bestUci ? ', das ist der beste Zug' : ''}.` })
      addXp(15)
    } else {
      signalWrong()
      setRetry({ ply, result: 'bad', tried: uci, text: `Nicht ganz. ${san} kostet etwa ${Math.round(loss)} Prozentpunkte. Nochmal?` })
    }
  }
  const winWhite = cur ? cur.winWhite : 50
  const score = cur ? cur.evalWhite : a.startEvalWhite
  const me = game.color
  const white = me === 'white' ? 'Du' : game.opponent
  const black = me === 'black' ? 'Du' : game.opponent

  const resultWord = game.result === 'win' ? 'Sieg' : game.result === 'loss' ? 'Niederlage' : 'Draw'
  const openAnalysis = (p: number) => { setRetry(null); setTab('analyse'); go(p) }
  const onWheel = (e: React.WheelEvent) => {
    const now = Date.now()
    if (now - wheelAt.current < 70 || Math.abs(e.deltaY) < 4) return
    wheelAt.current = now
    setTab('analyse')
    go(ply + (e.deltaY > 0 ? 1 : -1))
  }

  return (
    <div className="review arena">
      {summary && insights && (
        <GameSummary
          result={game.result}
          accuracy={a.accuracy}
          counts={a.labelCounts[me]}
          text={insights.summary}
          mistakes={a.mistakes.filter((x) => x.color === me).length}
          onAnalyze={() => { sessionStorage.removeItem('zugzwang-summary'); setSummary(false) }}
          onTrain={() => { sessionStorage.removeItem('zugzwang-summary'); location.hash = '#/train' }}
          onNew={() => { sessionStorage.removeItem('zugzwang-summary'); location.hash = '#/play' }}
        />
      )}
      <div className="arena-board review-board" onWheel={onWheel}>
        <div className="player-line"><span className="player-avatar">{game.opponent.slice(0, 1).toUpperCase()}</span>{game.opponent} {game.opponentRating > 0 && <span className="muted">({game.opponentRating})</span>}</div>
        <div className="board-row">
          <EvalBar winWhite={winWhite} score={score} orientation={me} />
          <Board
            fen={fen}
            orientation={me}
            lastMove={retrying ? null : lastMove}
            arrows={arrows}
            badge={retrying ? null : badge}
            interactive={!!retrying && retry.result === 'open' && !retry.tried}
            onMove={tryMove}
          />
        </div>
        <div className="player-line"><span className="player-avatar me">Du</span>Du {game.rating > 0 && <span className="muted">({game.rating})</span>}</div>
      </div>

      <aside className="arena-side review-panel">
        <header className="rp-head">
          <div className="rp-title">
            <button className="link rp-back" onClick={onBack} aria-label="Zurück zu den Partien">←</button>
            <div>
              <h2>Partie-Review</h2>
              <span className="muted">{white} – {black} · {resultWord}{game.url && <> · <a href={game.url} target="_blank" rel="noreferrer">chess.com</a></>}</span>
            </div>
          </div>
          <div className="rp-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'bericht'} className={tab === 'bericht' ? 'on' : ''} onClick={() => setTab('bericht')}><span className="emo">📊</span> Bericht</button>
            <button role="tab" aria-selected={tab === 'analyse'} className={tab === 'analyse' ? 'on' : ''} onClick={() => setTab('analyse')}><span className="emo">🔍</span> Analyse</button>
          </div>
        </header>

        {tab === 'bericht' ? (
          <div className="rp-body rp-report">
            {insights && (
              <div className="coach-bubble">
                <img src={`${import.meta.env.BASE_URL}mark-nacht.svg`} alt="" />
                <p>{insights.summary}</p>
              </div>
            )}
            <div className="rp-acc">
              <div className="rp-acc__me"><small>Du</small><b>{de1(a.accuracy)}</b><span>Genauigkeit</span></div>
              <div className="rp-acc__opp"><small>{game.opponent}</small><b>{de1(a.opponentAccuracy)}</b><span>Genauigkeit</span></div>
            </div>
            <WinChart moves={moves} start={50} current={ply} onSelect={openAnalysis} />
            <LabelTable counts={a.labelCounts} me={me} />
            {insights && insights.keyMoments.length > 0 && (
              <>
                <span className="zz-eyebrow rp-sub">Schlüsselmomente</span>
                <div className="rp-moments">
                  {insights.keyMoments.map((k) => (
                    <button key={k.ply} className="key-moment" onClick={() => openAnalysis(k.ply)}>
                      <span className="mini-icon" style={{ background: LABELS[moves[k.ply].label].color }}>{LABELS[moves[k.ply].label].symbol}</span>
                      Zug {k.moveNumber}: <San san={k.san} white={me === 'white'} />
                    </button>
                  ))}
                </div>
              </>
            )}
            {insights?.avgSpentMe != null && (
              <p className="muted">
                Im Schnitt {formatSec(insights.avgSpentMe)} pro Zug
                {insights.longestThink && <> · am längsten bei Zug {Math.floor(insights.longestThink.ply / 2) + 1} ({formatSec(insights.longestThink.sec)})</>}
              </p>
            )}
          </div>
        ) : (
          <div className="rp-body rp-analysis">
            <div className="coach-bubble" style={cur ? { ['--lc' as string]: LABELS[cur.label].color } : undefined}>
              <img src={`${import.meta.env.BASE_URL}mark-nacht.svg`} alt="" />
              <div className="coach-bubble__text">
                {cur ? (
                  <>
                    <div className="label-head" style={{ color: LABELS[cur.label].color }}>
                      <span className="label-icon" style={{ background: LABELS[cur.label].color }}>{LABELS[cur.label].symbol}</span>
                      <span><San san={cur.san} white={cur.color === 'white'} /> ist {cur.label === 'book' ? 'ein Book-Zug' : `ein ${LABELS[cur.label].name}`}</span>
                      <span className="score">{formatScore(cur.evalWhite)}</span>
                    </div>
                    {cur.bestSan && cur.bestUci !== cur.uci && !['best', 'book', 'brilliant', 'great'].includes(cur.label) && (
                      <p>Der beste Zug war <strong><San san={cur.bestSan} white={cur.color === 'white'} /></strong>.</p>
                    )}
                    {cur.clockSec !== null && (
                      <p className="muted">
                        {insights?.spent[ply] != null && <>Bedenkzeit {formatSec(insights.spent[ply]!)} · </>}
                        Restzeit {Math.floor(cur.clockSec / 60)}:{String(Math.floor(cur.clockSec % 60)).padStart(2, '0')}
                      </p>
                    )}
                    {retrying ? (
                      <div className={`feedback ${retry.result === 'good' ? 'good' : retry.result === 'bad' ? 'bad' : ''}`}>
                        <p style={{ margin: 0 }}>{retry.text ?? 'Du bist am Zug. Finde einen besseren Zug als ' + sanShow(cur.san) + '.'}</p>
                        <div className="row">
                          {retry.result === 'bad' && <button className="primary" onClick={() => setRetry({ ply, result: 'open' })}><span className="emo">🔁</span>Nochmal</button>}
                          <button className="secondary" onClick={() => setRetry(null)}>{retry.result === 'good' ? 'Weiter' : 'Abbrechen'}</button>
                        </div>
                      </div>
                    ) : canRetry ? (
                      <button className="primary rp-retry" onClick={() => setRetry({ ply, result: 'open' })}><span className="emo">🎯</span>Besseren Zug finden</button>
                    ) : null}
                  </>
                ) : (
                  <p className="muted" style={{ margin: 0 }}>Startstellung. Mit ▶, den Pfeiltasten oder dem Mausrad über dem Brett gehst du durch die Partie.</p>
                )}
              </div>
            </div>

            {engineOn && viewFen && (
              <div className="rp-engine">
                {lines && lines.fen === viewFen && lines.ev.lines ? (
                  <ol className="engine-lines">
                    {lines.ev.lines.map((l, i) => (
                      <li key={i}>
                        <span className="engine-score">{formatScore(viewFen.split(' ')[1] === 'w' ? l.score : negate(l.score) as Score)}</span>
                        <span className="engine-pv">{pvToSan(viewFen, l.pv.slice(0, 8))}</span>
                      </li>
                    ))}
                  </ol>
                ) : <p className="muted">Stockfish rechnet …</p>}
              </div>
            )}

            {viewFen && <a className="link rp-board-link" href={`#/board/${encodeURIComponent(viewFen)}`}>Stellung im Analysebrett öffnen</a>}

            <div className="rp-chart"><WinChart moves={moves} start={50} current={ply} onSelect={openAnalysis} /></div>

            <div className="movelist" ref={listRef}>
              {Array.from({ length: Math.ceil(moves.length / 2) }, (_, r) => (
                <div className="move-row" key={r}>
                  <span className="move-no">{r + 1}.</span>
                  {[moves[2 * r], moves[2 * r + 1]].map((m) =>
                    m ? (
                      <button key={m.ply} data-ply={m.ply} className={`move ${m.ply === ply ? 'current' : ''}`} onClick={() => openAnalysis(m.ply)}>
                        <span className="mini-icon" style={{ background: LABELS[m.label].color }} title={LABELS[m.label].name}>{LABELS[m.label].symbol}</span>
                        <San san={m.san} white={m.color === 'white'} />
                        {insights?.spent[m.ply] != null && <span className="move-time" title={`${formatSec(insights.spent[m.ply]!)} Bedenkzeit`}>{formatSec(insights.spent[m.ply]!)}</span>}
                      </button>
                    ) : <span key="empty" />,
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <footer className="rp-foot">
          {tab === 'bericht' ? (
            <button className="primary rp-start" onClick={() => openAnalysis(insights?.keyMoments[0]?.ply ?? 0)}><span className="emo">▶️</span>{insights?.keyMoments.length ? 'Zum ersten Schlüsselmoment' : 'Review starten'}</button>
          ) : (
            <>
              <div className="rp-toggles">
                <button className={`rp-toggle ${showBest ? 'on' : ''}`} onClick={() => setShowBest(!showBest)} title="Besten Zug als Pfeil zeigen">↗ Pfeil</button>
                <button className={`rp-toggle ${engineOn ? 'on' : ''}`} onClick={() => setEngineOn(!engineOn)} title="Stockfish 19, drei beste Varianten">⚙️ Engine</button>
                <span className="rp-ply">{ply < 0 ? 'Start' : `Zug ${Math.floor(ply / 2) + 1} von ${Math.ceil(moves.length / 2)}`}</span>
              </div>
              <div className="nav-buttons">
                <button onClick={() => go(-1)} aria-label="Anfang" title="Anfang (↑)">⏮</button>
                <button onClick={() => go(ply - 1)} aria-label="Zurück" title="Zurück (←)">◀</button>
                <button className="primary" onClick={() => go(ply + 1)} aria-label="Vor" title="Vor (→)">▶</button>
                <button onClick={() => go(last)} aria-label="Ende" title="Ende (↓)">⏭</button>
              </div>
            </>
          )}
        </footer>
      </aside>
    </div>
  )
}

const de1 = (x: number) => x.toFixed(1).replace('.', ',')

/** Zug in Figurennotation: der Buchstabe wird durch die Figur des aktiven Sets ersetzt. */
export function San({ san, white }: { san: string; white: boolean }) {
  const m = /^([KQRBN])(.*)$/.exec(san)
  if (!m) return <span className="san">{san}</span>
  const set = getLook().pieces
  const src = set === 'cburnett' ? null : `${import.meta.env.BASE_URL}pieces/${set}/${white ? 'w' : 'b'}${m[1]}.svg`
  const letter = m[1]
  return (
    <span className="san">
      {src ? <img className="san-piece" src={src} alt={letter} /> : letter}
      {m[2]}
    </span>
  )
}

const TITLES = { win: 'Stark gespielt.', draw: 'Gut verteidigt.', loss: 'Daraus lernst du.' } as const

function GameSummary(props: {
  result: 'win' | 'draw' | 'loss'
  accuracy: number
  counts: Partial<Record<MoveLabel, number>>
  text: string
  mistakes: number
  onAnalyze: () => void
  onTrain: () => void
  onNew: () => void
}) {
  const { result, accuracy, counts, text, mistakes } = props
  const shown: MoveLabel[] = ['great', 'best', 'excellent', 'blunder']
  return (
    createPortal(<div className="levelup summary-overlay" role="dialog" aria-label="Partie beendet">
      <div className="panel game-summary">
        <span className="eyebrow">Partie beendet · {result === 'win' ? 'Sieg' : result === 'draw' ? 'Draw' : 'Niederlage'}</span>
        <h1 className="display-l">{TITLES[result]}</h1>
        <div className="summary-stats">
          <div><b>{de1(accuracy)}</b><span>Genauigkeit</span></div>
          <div><b>{mistakes}</b><span>neue Fehlerkarten</span></div>
        </div>
        <div className="highlights">
          {shown.map((l) => (
            <div key={l} className="highlight">
              <span className="label-icon" style={{ background: LABELS[l].color }}>{LABELS[l].symbol}</span>
              <b>{counts[l] ?? 0}</b>
              <span>{LABELS[l].name}</span>
            </div>
          ))}
        </div>
        <div className="summary-coach">
          <img src={`${import.meta.env.BASE_URL}mark-nacht.svg`} alt="" />
          <p>{text}</p>
        </div>
        <button className="primary big-btn summary-main" onClick={props.onAnalyze}><Icon name="review" /> Partie analysieren</button>
        <div className="summary-row">
          <button className="secondary" onClick={props.onTrain}><Icon name="fehler" /> Fehler üben</button>
          <button className="secondary" onClick={props.onNew}><span className="emo">♟️</span>Neue Partie</button>
        </div>
      </div>
    </div>, document.body)
  )
}

function pvToSan(fen: string, pv: string[]): string {
  let pos = fen
  const out: string[] = []
  let num = Number(fen.split(' ')[5] ?? 1)
  let white = fen.split(' ')[1] === 'w'
  for (const [i, u] of pv.entries()) {
    const mv = playUci(pos, u)
    if (!mv) break
    if (white) out.push(`${num}.${sanShow(mv.san)}`)
    else out.push(i === 0 ? `${num}…${sanShow(mv.san)}` : sanShow(mv.san))
    if (!white) num++
    white = !white
    pos = mv.after
  }
  return out.join(' ')
}

function LabelTable({ counts, me }: { counts: { white: Partial<Record<MoveLabel, number>>; black: Partial<Record<MoveLabel, number>> }; me: 'white' | 'black' }) {
  const opp = me === 'white' ? 'black' : 'white'
  return (
    <table className="label-table">
      <thead><tr><th>Du</th><th /><th>Gegner</th></tr></thead>
      <tbody>
        {LABEL_ORDER.map((l) => (
          <tr key={l}>
            <td style={{ color: LABELS[l].color }}>{counts[me][l] ?? 0}</td>
            <td><span className="mini-icon" style={{ background: LABELS[l].color }}>{LABELS[l].symbol}</span> {LABELS[l].name}</td>
            <td style={{ color: LABELS[l].color }}>{counts[opp][l] ?? 0}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
