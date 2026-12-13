// Analysebrett: frei Züge ausprobieren, Stockfish zeigt Bewertung und die drei besten Fortsetzungen.
import { Chess } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { Board, type Arrow } from '../components/Board'
import { EvalBar } from '../components/EvalBar'
import { formatScore } from '../lib/analyze'
import { loadPosition, positions, pvText, START_FEN } from '../lib/board'
import { sanShow } from '../lib/explain'
import { getEngine } from '../lib/pipeline'
import type { Evaluation } from '../lib/uci'
import { negate, winPercent, type Score } from '../lib/winprob'
import { LINES } from '../lib/openings'

export function AnalysisBoard({ initialFen }: { initialFen?: string }) {
  const [start, setStart] = useState(() => loadPosition(initialFen ?? '')?.fen ?? START_FEN)
  const [moves, setMoves] = useState<string[]>([])
  const [cursor, setCursor] = useState(0)
  const [orientation, setOrientation] = useState<'white' | 'black'>(() => (initialFen?.split(' ')[1] === 'b' ? 'black' : 'white'))
  const [ev, setEv] = useState<{ fen: string; ev: Evaluation } | null>(null)
  const [loadOpen, setLoadOpen] = useState(false)
  const [loadText, setLoadText] = useState('')
  const [loadError, setLoadError] = useState<string | null>(null)

  const line = useMemo(() => positions(start, moves), [start, moves])
  const fen = line[Math.min(cursor, line.length - 1)].fen
  const whiteToMove = fen.split(' ')[1] === 'w'
  const book = useMemo(() => bookInfo(fen), [fen])

  useEffect(() => {
    let alive = true
    const t = window.setTimeout(() => {
      getEngine().evaluate(fen, 16, 3).then((e) => { if (alive) setEv({ fen, ev: e }) }).catch(() => {})
    }, 150)
    return () => { alive = false; window.clearTimeout(t) }
  }, [fen])

  // Pfeiltasten wie in der Analyse
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'TEXTAREA') return
      if (e.key === 'ArrowLeft') setCursor((c) => Math.max(0, c - 1))
      if (e.key === 'ArrowRight') setCursor((c) => Math.min(line.length - 1, c + 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [line.length])

  const onMove = (uci: string) => {
    const next = [...moves.slice(0, cursor), uci]
    setMoves(next)
    setCursor(next.length)
  }

  const current = ev && ev.fen === fen ? ev.ev : null
  const whiteScore: Score | null = current ? (whiteToMove ? current.score : negate(current.score)) : null
  const arrows: Arrow[] = current?.bestMove ? [{ from: current.bestMove.slice(0, 2), to: current.bestMove.slice(2, 4), color: 'blue' }] : []

  const load = () => {
    const r = loadPosition(loadText)
    if (!r) { setLoadError('Weder eine gültige FEN noch eine lesbare PGN.'); return }
    setStart(r.fen)
    setMoves(r.moves)
    setCursor(r.moves.length)
    setLoadOpen(false)
    setLoadError(null)
    setLoadText('')
  }

  return (
    <div className="train">
      <div className="train-board">
        <div className="board-row">
          <EvalBar winWhite={whiteScore ? winPercent(whiteScore) : 50} score={whiteScore ?? { cp: 0 }} orientation={orientation} />
          <Board fen={fen} orientation={orientation} interactive onMove={onMove} lastMove={cursor > 0 ? [moves[cursor - 1].slice(0, 2), moves[cursor - 1].slice(2, 4)] : null} arrows={arrows} />
        </div>
      </div>
      <aside className="panel train-side og-side ab-side">
        <div className="ab-head">
          <h1 className="og-title">Analysebrett</h1>
          <div className="ab-tools">
            <button className="link" onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))} title="Brett drehen">Drehen</button>
            <button className="link" onClick={() => setLoadOpen((x) => !x)} title="Stellung als FEN oder Partie als PGN laden">Laden</button>
            <button className="link" onClick={() => { setStart(START_FEN); setMoves([]); setCursor(0) }}>Neu</button>
          </div>
        </div>
        {loadOpen && (
          <div className="pgn-paste">
            <textarea rows={4} value={loadText} onChange={(e) => setLoadText(e.target.value)} placeholder="FEN oder PGN einfügen" aria-label="FEN oder PGN" autoFocus />
            <div className="row">
              <button className="secondary" onClick={load} disabled={!loadText.trim()}>Übernehmen</button>
              <button className="link" onClick={() => { setLoadOpen(false); setLoadError(null) }}>Schließen</button>
            </div>
            {loadError && <p className="feedback bad">{loadError}</p>}
          </div>
        )}
        {book && (
          <div className="og-current ab-book">
            <small>Eröffnung · {book.color === 'white' ? 'dein Weiß-Repertoire' : 'dein Schwarz-Repertoire'}</small>
            <b>{book.name}</b>
            {book.note && <p className="op-idea">{book.note}</p>}
          </div>
        )}
        <div className="ab-engine">
          {current?.lines?.length ? (
            <ol className="engine-lines">
              {current.lines.map((l, i) => (
                <li key={i}>
                  <span className="engine-score">{formatScore(whiteToMove ? l.score : (negate(l.score) as Score))}</span>
                  <span className="engine-pv">{pvText(fen, l.pv)}</span>
                </li>
              ))}
            </ol>
          ) : <p className="muted">{overText(fen) ?? 'Stockfish rechnet …'}</p>}
        </div>
        <div className="board-moves ab-moves">
          {line.length > 1 ? line.slice(1).map((p, i) => (
            <button key={i} className={`board-move ${cursor === i + 1 ? 'on' : ''}`} onClick={() => setCursor(i + 1)}>
              {((start.split(' ')[1] === 'w' ? i : i + 1) % 2 === 0) && <span className="move-no">{Math.floor((start.split(' ')[1] === 'w' ? i : i + 1) / 2) + Number(start.split(' ')[5] ?? 1)}.</span>}
              {sanShow(p.san ?? '')}
            </button>
          )) : <p className="muted">Zieh beliebige Züge für beide Seiten. Stockfish zeigt die Bewertung und die drei besten Fortsetzungen, der blaue Pfeil den besten Zug.</p>}
        </div>
        <div className="ab-nav">
          <button className="secondary" aria-label="Zum Anfang" onClick={() => setCursor(0)} disabled={cursor === 0}>⏮</button>
          <button className="secondary" aria-label="Zug zurück" onClick={() => setCursor((c) => Math.max(0, c - 1))} disabled={cursor === 0}>◀</button>
          <button className="secondary" aria-label="Zug vor" onClick={() => setCursor((c) => Math.min(line.length - 1, c + 1))} disabled={cursor >= line.length - 1}>▶</button>
          <button className="secondary" aria-label="Zum Ende" onClick={() => setCursor(line.length - 1)} disabled={cursor >= line.length - 1}>⏭</button>
        </div>
      </aside>
    </div>
  )
}

/** Stellung aus einer Repertoire-Linie (auch über Zugumstellung): Name und Idee des letzten Zugs. */
function bookInfo(fen: string): { name: string; color: 'white' | 'black'; note: string | null } | null {
  const key = fen.split(' ').slice(0, 4).join(' ')
  let best: { name: string; color: 'white' | 'black'; note: string | null; ply: number } | null = null
  for (const l of LINES) {
    for (let k = l.fens.length - 1; k >= 1; k--) {
      if (l.fens[k].split(' ').slice(0, 4).join(' ') !== key) continue
      if (!best || k > best.ply) best = { name: l.name, color: l.color, note: l.notes[k - 1] ?? null, ply: k }
      break
    }
  }
  return best
}

function overText(fen: string): string | null {
  const c = new Chess(fen)
  if (c.isCheckmate()) return `Checkmate. ${c.turn() === 'w' ? 'Schwarz' : 'Weiß'} gewinnt.`
  if (c.isStalemate()) return 'Stalemate. Draw.'
  if (c.isDraw()) return 'Draw.'
  return null
}
