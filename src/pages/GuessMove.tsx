// "Zug raten": Eine aktuelle Profipartie (Lichess-Übertragung) nachspielen und jeden Zug einer Seite selbst finden.
import { useEffect, useRef, useState } from 'react'
import { sanShow } from '../lib/explain'
import { ToMove } from '../components/ToMove'
import { Board, type Arrow } from '../components/Board'
import { playUci } from '../lib/analyze'
import { classicGames, guessPoints, guessVerdict, parseRound, type GuessGame } from '../lib/guess'
import { loadNews, loadRoundPgn } from '../lib/news'
import { getEngine } from '../lib/pipeline'
import { addXp, signalRight, signalWrong } from '../lib/progress'
import { winPercent } from '../lib/winprob'

type Load = { state: 'loading' } | { state: 'ready'; games: GuessGame[]; source: 'live' | 'classic'; note?: string }

export function GuessMove({ roundId }: { roundId?: string }) {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [game, setGame] = useState<GuessGame | null>(null)
  const [side, setSide] = useState<'white' | 'black' | null>(null)
  const [pick, setPick] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      let id = roundId
      try {
        if (!id) id = (await loadNews()).items.find((i) => i.roundId)?.roundId
        if (id) {
          const games = parseRound(await loadRoundPgn(id))
          if (games.length && alive) return setLoad({ state: 'ready', games, source: 'live' })
        }
      } catch {
        /* Lichess nicht erreichbar: Klassiker */
      }
      if (alive) setLoad({ state: 'ready', games: classicGames(), source: 'classic', note: id ? 'Diese Runde hat noch keine fertigen Partien.' : 'Lichess ist gerade nicht erreichbar.' })
    })()
    return () => {
      alive = false
    }
  }, [roundId])

  if (game) return <GuessPlay game={game} side={side ?? (game.result === '0-1' ? 'black' : 'white')} onBack={() => setGame(null)} />

  const games = load.state === 'ready' ? load.games : []
  const sel = games.find((g) => g.id === pick) ?? games[0]
  const winner = sel?.result === '0-1' ? 'black' : 'white'
  const mySide = side ?? winner
  const preview = sel ? sel.moves[Math.min(sel.startPly, sel.moves.length - 1)]?.fen : undefined
  return (
    <div className="train train--preview">
      <div className="train-board">
        <Board fen={preview ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'} orientation={mySide} />
      </div>
      <aside className="panel train-side og-side">
        <h1 className="og-title">Zug raten</h1>
        <p className="op-idea">Spiel eine Meisterpartie nach und finde selbst die Züge einer Seite. Genau getroffen gibt 5 Punkte, ein gleich starker Zug 4.</p>
        {load.state === 'loading' && <p className="muted">Lade Partien …</p>}
        {sel && (
          <>
            <div className="og-current">
              <small>{load.state === 'ready' && load.source === 'live' ? 'Aktuelles Turnier' : 'Klassiker'}</small>
              <b>{sel.white} – {sel.black}</b>
              <small>{sel.event ? `${sel.event} · ` : ''}{Math.ceil(sel.moves.length / 2)} Züge · {sel.result === '*' ? 'läuft noch' : sel.result}</small>
            </div>
            <div className="pb-opts">
              <span className="muted gm-label">Ich spiele</span>
              <div className="pb-seg" role="radiogroup" aria-label="Seite">
                <button role="radio" aria-checked={mySide === 'white'} className={mySide === 'white' ? 'on' : ''} onClick={() => setSide('white')}>Weiß</button>
                <button role="radio" aria-checked={mySide === 'black'} className={mySide === 'black' ? 'on' : ''} onClick={() => setSide('black')}>Schwarz</button>
              </div>
            </div>
            <button className="primary big-btn og-go" onClick={() => { setSide(mySide); setGame(sel) }}>Starten</button>
            {load.state === 'ready' && load.source === 'classic' && load.note && <p className="muted og-tip">{load.note} Deshalb gibt es Klassiker zum Raten.</p>}
            <h3 className="og-sub">Partien</h3>
            <ol className="og-list">
              {games.map((g) => (
                <li key={g.id}>
                  <button className={`og-row pz-row ${g.id === sel.id ? 'on' : ''}`} onClick={() => { setPick(g.id); setSide(null) }}>
                    <span>
                      <b>{g.white} – {g.black}</b>
                      <small>{g.event ?? ''} · {Math.ceil(g.moves.length / 2)} Züge · {g.result === '*' ? 'läuft' : g.result}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </aside>
    </div>
  )
}

interface Feedback {
  guess: string
  points: number
  san?: string
}

function GuessPlay({ game, side, onBack }: { game: GuessGame; side: 'white' | 'black'; onBack: () => void }) {
  const myTurn = (p: number) => (p % 2 === 0) === (side === 'white')
  const firstPly = myTurn(game.startPly) ? game.startPly : game.startPly + 1
  const [ply, setPly] = useState(firstPly)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [busy, setBusy] = useState(false)
  const [score, setScore] = useState({ points: 0, tries: 0, hits: 0 })
  const done = ply >= game.moves.length
  const finished = useRef(false)

  useEffect(() => {
    if (done && !finished.current && score.tries) {
      finished.current = true
      void addXp(score.points)
    }
  }, [done, score])

  const current = game.moves[ply]
  const fen = feedback ? current.fen : done ? endFen(game) : current.fen
  const prev = game.moves[ply - 1]

  const onMove = async (uci: string) => {
    if (busy || feedback || done) return
    const played = current.uci
    const matched = uci === played || (uci.length === 4 && played.startsWith(uci))
    let points = 5
    if (!matched) {
      setBusy(true)
      try {
        const engine = getEngine()
        const after = (u: string) => playUci(current.fen, u)?.after
        const [mine, theirs] = await Promise.all([engine.evaluate(after(uci)!, 12), engine.evaluate(after(played)!, 12)])
        const loss = Math.max(0, 100 - winPercent(theirs.score) - (100 - winPercent(mine.score)))
        points = guessPoints(false, loss)
      } catch {
        // Stockfish nicht verfügbar: ohne Bewertung nur „nicht der Partiezug“
        points = 0
      } finally {
        setBusy(false)
      }
    }
    setFeedback({ guess: uci, points, san: playUci(current.fen, uci)?.san })
    if (points >= 4) signalRight()
    else if (points <= 1) signalWrong()
    setScore((s) => ({ points: s.points + points, tries: s.tries + 1, hits: s.hits + (matched ? 1 : 0) }))
  }

  const next = () => {
    setFeedback(null)
    // Partiezug und Antwort des Gegners einspielen
    setPly((p) => p + 2)
  }

  const arrows: Arrow[] = feedback
    ? [
        ...(feedback.points < 5 ? [{ from: feedback.guess.slice(0, 2), to: feedback.guess.slice(2, 4), color: (feedback.points >= 3 ? 'blue' : 'red') as Arrow['color'] }] : []),
        { from: current.uci.slice(0, 2), to: current.uci.slice(2, 4), color: 'green' },
      ]
    : []
  const moveNo = Math.floor(ply / 2) + 1
  const myTotal = game.moves.filter((_, i) => i >= firstPly && myTurn(i)).length
  const pct = score.tries ? Math.round((100 * score.points) / (5 * score.tries)) : 0

  return (
    <div className="train">
      <div className="train-board">
        <Board fen={fen} orientation={side} interactive={!feedback && !done && !busy} onMove={onMove} lastMove={!feedback && prev ? [prev.uci.slice(0, 2), prev.uci.slice(2, 4)] : null} arrows={arrows} />
      </div>
      <aside className="panel train-side og-side">
        <button className="link sp-back" onClick={onBack}>← Andere Partie</button>
        <ToMove color={side} task={done ? `Partie zu Ende (${game.result})` : `Zug ${moveNo}: Was spielte ${side === 'white' ? game.white : game.black}?`} state={feedback ? (feedback.points >= 3 ? 'good' : 'bad') : null} title={feedback ? (feedback.points === 5 ? 'Partiezug getroffen!' : feedback.points >= 3 ? 'Auch gut' : 'Nicht ganz') : undefined} />
        <p className="muted pz-meta">{game.white} – {game.black}{game.event ? ` · ${game.event}` : ''}</p>
        <div className="og-progress"><span><b>{Math.min(score.tries, myTotal)}</b> von {myTotal} Zügen</span><span className="og-bar"><i style={{ width: `${(100 * score.tries) / Math.max(1, myTotal)}%` }} /></span></div>
        <div className="gs-stats">
          <span><b>{score.points}</b><small>Punkte</small></span>
          <span><b>{score.hits}/{score.tries}</b><small>genau getroffen</small></span>
          <span><b>{pct} %</b><small>der Punkte</small></span>
        </div>
        {!done && !feedback && (
          <>
            {prev && <p className="muted">Zuletzt: {sanShow(prev.san)}</p>}
            {busy && <p className="muted">Stockfish prüft deinen Zug …</p>}
          </>
        )}
        {feedback && (
          <div className={`feedback ${feedback.points >= 3 ? 'good' : 'bad'}`}>
            <p><strong>{guessVerdict(feedback.points)}</strong> (+{feedback.points})</p>
            {feedback.points < 5 && <p>Du: {feedback.san ? sanShow(feedback.san) : ''}. In der Partie kam {sanShow(current.san)} (grün).</p>}
          </div>
        )}
        {done && (
          <div className="feedback good">
            <p>{score.points} Punkte aus {score.tries} Zügen, {pct} % der möglichen Punkte. {pct >= 70 ? 'Du denkst schon wie die Profis.' : pct >= 45 ? 'Solide. Achte bei Abweichungen auf den Plan hinter dem Partiezug.' : 'Schau dir die grünen Pfeile an: Was wollte der Profi damit?'}</p>
          </div>
        )}
        {(feedback || done) && (
          <div className="row pz-actions cy-act">
            {feedback && <button className="primary" onClick={next}>Weiter</button>}
            {done && <button className="primary" onClick={onBack}>Nächste Partie</button>}
          </div>
        )}
      </aside>
    </div>
  )
}

function endFen(game: GuessGame): string {
  const last = game.moves[game.moves.length - 1]
  return playUci(last.fen, last.uci)?.after ?? last.fen
}
