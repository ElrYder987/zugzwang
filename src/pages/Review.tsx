// Partie-Review: Züge durchschalten, Bewertung jedes Zuges, Gewinnchancen-Balken.
import { createPortal } from 'react-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useState } from 'react'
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
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, ply, last])

  const cur = ply >= 0 ? moves[ply] : null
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
      if (!after) return
      const ev = await getEngine().evaluate(after, 14)
      loss = winBefore - (100 - winPercent(ev.score))
    }
    const san = uciToSan(cur.fenBefore, uci) ?? uci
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

  return (
    <div className="review">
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
      <div className="review-board">
        <div className="player-line">{game.opponent} <span className="muted">{game.opponentRating}</span></div>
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
        <div className="player-line">Du <span className="muted">{game.rating}</span></div>
        <div className="nav-buttons">
          <button onClick={() => go(-1)} aria-label="Anfang">⏮</button>
          <button onClick={() => go(ply - 1)} aria-label="Zurück">◀</button>
          <button onClick={() => go(ply + 1)} aria-label="Vor">▶</button>
          <button onClick={() => go(last)} aria-label="Ende">⏭</button>
        </div>
      </div>

      <aside className="review-side">
        <div className="panel">
          <button className="link" onClick={onBack}>← Übersicht</button>
          <h2>Partie-Review</h2>
          <p className="muted">
            {white} gegen {black} · {game.result === 'win' ? 'Sieg' : game.result === 'loss' ? 'Niederlage' : 'Remis'} ·{' '}
            {game.url ? <a href={game.url} target="_blank" rel="noreferrer">auf chess.com</a> : 'Trainingspartie'}
          </p>
          <div className="accuracy">
            <div><span className="big">{de1(a.accuracy)}</span><span className="muted">Deine Genauigkeit</span></div>
            <div><span className="big">{de1(a.opponentAccuracy)}</span><span className="muted">Gegner</span></div>
          </div>
        </div>

        {insights && (
          <div className="panel coach">
            <span className="zz-eyebrow">Trainer</span>
            <p className="coach-text">{insights.summary}</p>
            <div className="highlights">
              {(['brilliant', 'great', 'best', 'excellent'] as MoveLabel[]).map((l) => (
                <div key={l} className="highlight">
                  <span className="mini-icon" style={{ background: LABELS[l].color }}>{LABELS[l].symbol}</span>
                  <b>{a.labelCounts[me][l] ?? 0}</b>
                  <span>{LABELS[l].name}</span>
                </div>
              ))}
            </div>
            {insights.keyMoments.length > 0 && (
              <>
                <span className="zz-eyebrow" style={{ display: 'block', marginTop: 16 }}>Schlüsselmomente</span>
                <div className="row">
                  {insights.keyMoments.map((k) => (
                    <button key={k.ply} className="secondary key-moment" onClick={() => { setRetry(null); go(k.ply) }}>
                      <span className="mini-icon" style={{ background: LABELS[moves[k.ply].label].color }}>{LABELS[moves[k.ply].label].symbol}</span>
                      Zug {k.moveNumber}: <San san={k.san} white={me === 'white'} />
                    </button>
                  ))}
                </div>
              </>
            )}
            {insights.avgSpentMe !== null && (
              <p className="muted" style={{ marginTop: 12 }}>
                Im Schnitt {formatSec(insights.avgSpentMe)} pro Zug
                {insights.longestThink && <> · am längsten bei Zug {Math.floor(insights.longestThink.ply / 2) + 1} ({formatSec(insights.longestThink.sec)})</>}
              </p>
            )}
          </div>
        )}

        <div className="panel explain">
          {cur ? (
            <>
              <div className="label-head" style={{ color: LABELS[cur.label].color }}>
                <span className="label-icon" style={{ background: LABELS[cur.label].color }}>{LABELS[cur.label].symbol}</span>
                <San san={cur.san} white={cur.color === 'white'} /> ist {LABELS[cur.label].name.toLowerCase() === 'eröffnung' ? 'ein Eröffnungszug' : `„${LABELS[cur.label].name}“`}
                <span className="score">{formatScore(cur.evalWhite)}</span>
              </div>
              {cur.bestSan && cur.bestUci !== cur.uci && !['best', 'book', 'brilliant', 'great'].includes(cur.label) && (
                <p>Bester Zug war <strong><San san={cur.bestSan} white={cur.color === 'white'} /></strong>.</p>
              )}
              {cur.clockSec !== null && (
                <p className="muted">
                  {insights?.spent[ply] != null && <>Bedenkzeit {formatSec(insights.spent[ply]!)} · </>}
                  Restzeit {Math.floor(cur.clockSec / 60)}:{String(Math.floor(cur.clockSec % 60)).padStart(2, '0')}
                </p>
              )}
              {canRetry && !retrying && (
                <button className="primary" onClick={() => setRetry({ ply, result: 'open' })}><Icon name="training" /> Besseren Zug finden</button>
              )}
              {retrying && (
                <div className={`feedback ${retry.result === 'good' ? 'good' : retry.result === 'bad' ? 'bad' : ''}`}>
                  <p style={{ margin: 0 }}>{retry.text ?? 'Du bist am Zug. Finde einen besseren Zug als ' + cur.san + '.'}</p>
                  <div className="row">
                    {retry.result === 'bad' && <button className="primary" onClick={() => setRetry({ ply, result: 'open' })}>Nochmal</button>}
                    <button className="secondary" onClick={() => setRetry(null)}>{retry.result === 'good' ? 'Weiter' : 'Abbrechen'}</button>
                  </div>
                </div>
              )}
              <label className="toggle"><input type="checkbox" checked={showBest} onChange={(e) => setShowBest(e.target.checked)} /> Besten Zug als Pfeil zeigen</label>
            </>
          ) : (
            <p className="muted">Mit ▶ oder den Pfeiltasten durch die Partie gehen.</p>
          )}
        </div>

        <div className="panel engine">
          <label className="toggle"><input type="checkbox" checked={engineOn} onChange={(e) => setEngineOn(e.target.checked)} /> Engine-Analyse (Stockfish 19, 3 Varianten)</label>
          {engineOn && viewFen && (
            lines && lines.fen === viewFen && lines.ev.lines ? (
              <ol className="engine-lines">
                {lines.ev.lines.map((l, i) => (
                  <li key={i}>
                    <span className="engine-score">{formatScore(viewFen.split(' ')[1] === 'w' ? l.score : negate(l.score) as Score)}</span>
                    <span className="engine-pv">{pvToSan(viewFen, l.pv.slice(0, 8))}</span>
                  </li>
                ))}
                <li className="muted">Tiefe {lines.ev.depth}</li>
              </ol>
            ) : <p className="muted">Rechnet …</p>
          )}
        </div>

        <div className="panel">
          <WinChart moves={moves} start={50} current={ply} onSelect={go} />
          <LabelTable counts={a.labelCounts} me={me} />
        </div>

        <div className="panel movelist">
          {Array.from({ length: Math.ceil(moves.length / 2) }, (_, r) => (
            <div className="move-row" key={r}>
              <span className="move-no">{r + 1}.</span>
              {[moves[2 * r], moves[2 * r + 1]].map((m) =>
                m ? (
                  <button key={m.ply} className={`move ${m.ply === ply ? 'current' : ''}`} onClick={() => go(m.ply)}>
                    <span className="mini-icon" style={{ background: LABELS[m.label].color }} title={LABELS[m.label].name}>{LABELS[m.label].symbol}</span>
                    <San san={m.san} white={m.color === 'white'} />
                    {insights?.spent[m.ply] != null && <span className="move-time" style={{ width: `${Math.max(2, Math.min(36, (insights.spent[m.ply]! / 30) * 36))}px` }} title={formatSec(insights.spent[m.ply]!)} />}
                  </button>
                ) : <span key="empty" />,
              )}
            </div>
          ))}
        </div>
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
  const letter = { K: 'K', Q: 'D', R: 'T', B: 'L', N: 'S' }[m[1]]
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
        <span className="eyebrow">Partie beendet · {result === 'win' ? 'Sieg' : result === 'draw' ? 'Remis' : 'Niederlage'}</span>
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
          <button className="secondary" onClick={props.onNew}>Neue Partie</button>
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
    if (white) out.push(`${num}.${mv.san}`)
    else out.push(i === 0 ? `${num}…${mv.san}` : mv.san)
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
