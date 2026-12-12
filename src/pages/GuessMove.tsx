// "Zug raten": Eine aktuelle Profipartie (Lichess-Übertragung) nachspielen und jeden Zug einer Seite selbst finden.
import { useEffect, useRef, useState } from 'react'
import { sanDe } from '../lib/explain'
import { Board, type Arrow } from '../components/Board'
import { playUci } from '../lib/analyze'
import { classicGames, guessPoints, guessVerdict, parseRound, type GuessGame } from '../lib/guess'
import { loadNews, loadRoundPgn } from '../lib/news'
import { getEngine } from '../lib/pipeline'
import { addXp } from '../lib/progress'
import { winPercent } from '../lib/winprob'

type Load = { state: 'loading' } | { state: 'ready'; games: GuessGame[]; source: 'live' | 'classic'; note?: string }

export function GuessMove({ roundId }: { roundId?: string }) {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [game, setGame] = useState<GuessGame | null>(null)
  const [side, setSide] = useState<'white' | 'black'>('white')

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

  if (game) return <GuessPlay game={game} side={side} onBack={() => setGame(null)} />

  return (
    <div className="page guess-page">
      <span className="eyebrow">Zug raten</span>
      <h1>Zug raten</h1>
      <p className="muted">
        Du spielst eine echte Profipartie nach und findest selbst die Züge einer Seite. Stockfish vergleicht jeden deiner Züge mit dem Partiezug: Genau getroffen gibt 5 Punkte, ein gleich starker Zug 4.
      </p>
      {load.state === 'loading' && <p className="muted">Lade Partien …</p>}
      {load.state === 'ready' && (
        <>
          {load.source === 'classic' && <p className="muted">{load.note} Hier ein Klassiker zum Raten.</p>}
          <div className="row" style={{ gap: 8, margin: '12px 0' }}>
            <span className="muted">Ich rate die Züge von</span>
            <button className={side === 'white' ? 'secondary' : 'link'} aria-pressed={side === 'white'} onClick={() => setSide('white')}>Weiß</button>
            <button className={side === 'black' ? 'secondary' : 'link'} aria-pressed={side === 'black'} onClick={() => setSide('black')}>Schwarz</button>
          </div>
          <div className="guess-list">
            {load.games.map((g) => (
              <button key={g.id} className="panel guess-game" onClick={() => setGame(g)}>
                <strong>{g.white}{g.whiteElo ? ` (${g.whiteElo})` : ''}</strong>
                <span className="muted">gegen</span>
                <strong>{g.black}{g.blackElo ? ` (${g.blackElo})` : ''}</strong>
                <span className="muted">{g.event ?? ''} · {Math.ceil(g.moves.length / 2)} Züge · {g.result === '*' ? 'läuft noch' : g.result}</span>
              </button>
            ))}
          </div>
        </>
      )}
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
      } finally {
        setBusy(false)
      }
    }
    setFeedback({ guess: uci, points, san: playUci(current.fen, uci)?.san })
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
  const pct = score.tries ? Math.round((100 * score.points) / (5 * score.tries)) : 0

  return (
    <div className="train">
      <div className="train-board">
        <Board fen={fen} orientation={side} interactive={!feedback && !done && !busy} onMove={onMove} lastMove={!feedback && prev ? [prev.uci.slice(0, 2), prev.uci.slice(2, 4)] : null} arrows={arrows} />
      </div>
      <aside className="panel train-side">
        <button className="link" onClick={onBack}>← Andere Partie</button>
        <p className="muted">{game.white} – {game.black}</p>
        <div className="guess-score">
          <span><strong>{score.points}</strong> Punkte</span>
          <span>{score.hits}/{score.tries} genau getroffen</span>
          <span>{pct} %</span>
        </div>
        {!done && !feedback && (
          <>
            <h2>Zug {moveNo}: Was spielst du?</h2>
            {prev && <p className="muted">Zuletzt: {sanDe(prev.san)}</p>}
            {busy && <p className="muted">Stockfish prüft deinen Zug …</p>}
          </>
        )}
        {feedback && (
          <div className={`feedback ${feedback.points >= 3 ? 'good' : 'bad'}`}>
            <p>
              <strong>{guessVerdict(feedback.points)}</strong> (+{feedback.points})
            </p>
            {feedback.points < 5 && <p>Du: {feedback.san ? sanDe(feedback.san) : ''}. In der Partie kam {sanDe(current.san)} (grün).</p>}
            <button className="primary" onClick={next}>Weiter</button>
          </div>
        )}
        {done && (
          <div className="feedback good">
            <p><strong>Partie zu Ende ({game.result}).</strong></p>
            <p>{score.points} Punkte aus {score.tries} Zügen, {pct} % der möglichen Punkte. {pct >= 70 ? 'Du denkst schon wie die Profis.' : pct >= 45 ? 'Solide. Achte bei Abweichungen auf den Plan hinter dem Partiezug.' : 'Schau dir die grünen Pfeile an: Was wollte der Profi damit?'}</p>
            <button className="primary" onClick={onBack}>Nächste Partie</button>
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
