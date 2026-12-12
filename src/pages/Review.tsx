// Partie-Review: Züge durchschalten, Bewertung jedes Zuges, Gewinnchancen-Balken.
import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Board, type Arrow } from '../components/Board'
import { EvalBar } from '../components/EvalBar'
import { WinChart } from '../components/WinChart'
import { formatScore } from '../lib/analyze'
import { db } from '../lib/db'
import { LABEL_ORDER, LABELS, type MoveLabel } from '../lib/labels'

export function Review({ gameId, initialPly, onBack }: { gameId: string; initialPly?: number; onBack: () => void }) {
  const game = useLiveQuery(() => db.games.get(gameId), [gameId])
  const [ply, setPly] = useState(initialPly ?? -1) // -1 = Ausgangsstellung
  const [showBest, setShowBest] = useState(true)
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
  const arrows = useMemo<Arrow[]>(() => {
    if (!cur || !showBest || !cur.bestUci || cur.bestUci === cur.uci) return []
    if (['best', 'book', 'brilliant', 'great', 'excellent'].includes(cur.label)) return []
    return [{ from: cur.bestUci.slice(0, 2), to: cur.bestUci.slice(2, 4), color: 'green' }]
  }, [cur, showBest])
  const badge = useMemo(() => (cur ? { square: cur.to, text: LABELS[cur.label].symbol, color: LABELS[cur.label].color } : null), [cur])
  const lastMove = useMemo<[string, string] | null>(() => (cur ? [cur.from, cur.to] : null), [cur])

  if (!game) return <p className="muted">Lade Partie …</p>
  if (!a) return <div className="panel"><p>Diese Partie ist noch nicht analysiert.</p><button onClick={onBack}>Zurück</button></div>

  const fen = cur ? cur.fenAfter : moves[0]?.fenBefore ?? 'start'
  const winWhite = cur ? cur.winWhite : 50
  const score = cur ? cur.evalWhite : a.startEvalWhite
  const me = game.color
  const white = me === 'white' ? 'Du' : game.opponent
  const black = me === 'black' ? 'Du' : game.opponent

  return (
    <div className="review">
      <div className="review-board">
        <div className="player-line">{me === 'white' ? `${game.opponent} (${game.opponentRating})` : `Du (${game.rating})`}</div>
        <div className="board-row">
          <EvalBar winWhite={winWhite} score={score} orientation={me} />
          <Board fen={fen} orientation={me} lastMove={lastMove} arrows={arrows} badge={badge} />
        </div>
        <div className="player-line">{me === 'white' ? `Du (${game.rating})` : `${game.opponent} (${game.opponentRating})`}</div>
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
            <a href={game.url} target="_blank" rel="noreferrer">auf chess.com</a>
          </p>
          <div className="accuracy">
            <div><span className="big">{a.accuracy.toFixed(1)}</span><span className="muted">Deine Genauigkeit</span></div>
            <div><span className="big">{a.opponentAccuracy.toFixed(1)}</span><span className="muted">Gegner</span></div>
          </div>
        </div>

        <div className="panel explain">
          {cur ? (
            <>
              <div className="label-head" style={{ color: LABELS[cur.label].color }}>
                <span className="label-icon" style={{ background: LABELS[cur.label].color }}>{LABELS[cur.label].symbol}</span>
                {cur.san} ist {LABELS[cur.label].name.toLowerCase() === 'eröffnung' ? 'ein Eröffnungszug' : `„${LABELS[cur.label].name}“`}
                <span className="score">{formatScore(cur.evalWhite)}</span>
              </div>
              {cur.bestSan && cur.bestUci !== cur.uci && !['best', 'book', 'brilliant', 'great'].includes(cur.label) && (
                <p>Bester Zug war <strong>{cur.bestSan}</strong>.</p>
              )}
              {cur.clockSec !== null && <p className="muted">Restzeit nach dem Zug: {Math.floor(cur.clockSec / 60)}:{String(Math.floor(cur.clockSec % 60)).padStart(2, '0')}</p>}
              <label className="toggle"><input type="checkbox" checked={showBest} onChange={(e) => setShowBest(e.target.checked)} /> Besten Zug als Pfeil zeigen</label>
            </>
          ) : (
            <p className="muted">Mit ▶ oder den Pfeiltasten durch die Partie gehen.</p>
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
                    {m.san}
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
