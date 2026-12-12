// Taktik-Training mit Lichess-Puzzles nach Motiv und eigenem Puzzle-Rating.
import { useEffect, useRef, useState } from 'react'
import { LineTrainer, type LineResult } from '../components/LineTrainer'
import type { View } from '../App'
import { addXp } from '../lib/progress'
import { explainMove } from '../lib/explainEngine'
import { DailyPuzzle } from './Sprint'
import { getPuzzleStats, loadIndex, loadTheme, pickPuzzle, recordPuzzle, THEME_NAMES, type Puzzle, type PuzzleStats } from '../lib/puzzles'

const GROUPS: { title: string; themes: string[] }[] = [
  { title: 'Grundmotive', themes: ['hangingPiece', 'fork', 'pin', 'skewer', 'discoveredAttack', 'trappedPiece', 'xRayAttack'] },
  { title: 'Matt finden', themes: ['mateIn1', 'mateIn2', 'mateIn3', 'backRankMate', 'doubleCheck', 'exposedKing', 'kingsideAttack'] },
  { title: 'Mattmuster', themes: ['smotheredMate', 'anastasiaMate', 'arabianMate', 'bodenMate', 'hookMate', 'dovetailMate'] },
  { title: 'Fortgeschritten', themes: ['deflection', 'attraction', 'sacrifice', 'capturingDefender', 'intermezzo', 'quietMove', 'clearance', 'defensiveMove', 'zugzwang'] },
  { title: 'Nach Phase', themes: ['opening', 'middlegame', 'endgame', 'pawnEndgame', 'rookEndgame', 'queenEndgame', 'knightEndgame', 'bishopEndgame', 'advancedPawn', 'promotion'] },
]

const THEME_EMO: Record<string, string> = {
  hangingPiece: '🎁', fork: '🍴', pin: '📌', skewer: '🍢', discoveredAttack: '💥', trappedPiece: '🪤', xRayAttack: '🩻',
  mateIn1: '1️⃣', mateIn2: '2️⃣', mateIn3: '3️⃣', backRankMate: '🧱', doubleCheck: '⚡', exposedKing: '👑', kingsideAttack: '🗡️',
  smotheredMate: '🐴', anastasiaMate: '👸', arabianMate: '🐪', bodenMate: '✂️', hookMate: '🪝', dovetailMate: '🕊️',
  deflection: '↪️', attraction: '🧲', sacrifice: '🎲', capturingDefender: '🛡️', intermezzo: '⏸️', quietMove: '🤫', clearance: '🧹', defensiveMove: '🏰', zugzwang: '🔒',
  opening: '🚪', middlegame: '⚔️', endgame: '🏁', pawnEndgame: '♟️', rookEndgame: '🏯', queenEndgame: '👸', knightEndgame: '🐎', bishopEndgame: '⛪', advancedPawn: '🚀', promotion: '⬆️',
}

export function Puzzles({ initialTheme, onFinished, limit, onOpen }: { initialTheme?: string; onFinished?: (solved: number, total: number) => void; limit?: number; onOpen?: (v: View) => void }) {
  const [index, setIndex] = useState<Record<string, number>>({})
  const [theme, setTheme] = useState<string | null>(initialTheme ?? null)
  const [stats, setStats] = useState<PuzzleStats | null>(null)

  useEffect(() => {
    loadIndex().then(setIndex)
    getPuzzleStats().then(setStats)
  }, [])

  if (!theme) {
    return (
      <div>
        <section className="panel hero">
          <div>
            <h1>Taktik</h1>
            <p className="muted">Echte Stellungen aus Lichess-Partien. Erst der Zug des Gegners, dann bist du dran.</p>
          </div>
          {stats && <div className="stat"><span className="big">{stats.rating}</span><span className="muted">Dein Puzzle-Rating · {stats.played} gelöst/versucht</span></div>}
        </section>
        {onOpen && (
          <div className="quick-tiles">
            <DailyPuzzle compact onOpen={() => onOpen({ name: 'daily' })} />
            <button className="panel daily-card" onClick={() => onOpen({ name: 'sprint' })}>
              <span className="eyebrow">Puzzle-Sprint</span>
              <strong>3 Minuten, 3 Fehler</strong>
              <span className="muted">Wie viele schaffst du, bevor die Zeit abläuft?</span>
            </button>
          </div>
        )}
        {GROUPS.map((g) => (
          <section className="panel" key={g.title}>
            <h2>{g.title}</h2>
            <div className="tiles">
              {g.themes.filter((t) => index[t]).map((t) => {
                const s = stats?.themes[t]
                return (
                  <button key={t} className="tile tile--emo" onClick={() => setTheme(t)}>
                    <span className="tile-emo" aria-hidden="true">{THEME_EMO[t] ?? '🧩'}</span>
                    <strong>{THEME_NAMES[t]}</strong>
                    <span className="muted">{s ? `${Math.round((100 * s.solved) / s.tried)} % von ${s.tried}` : 'noch nicht geübt'}</span>
                  </button>
                )
              })}
            </div>
          </section>
        ))}
        {!Object.keys(index).length && <p className="muted">Puzzles werden geladen …</p>}
      </div>
    )
  }
  return <PuzzleSession theme={theme} onBack={() => setTheme(null)} limit={limit} onFinished={onFinished} />
}

export function PuzzleSession({ theme, onBack, limit, onFinished }: { theme: string; onBack?: () => void; limit?: number; onFinished?: (solved: number, total: number) => void }) {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [stats, setStats] = useState<PuzzleStats | null>(null)
  const [result, setResult] = useState<LineResult | null>(null)
  const [reveal, setReveal] = useState(0)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [count, setCount] = useState({ solved: 0, total: 0 })
  const [error, setError] = useState<string | null>(null)

  const next = async () => {
    try {
      const [list, s] = await Promise.all([loadTheme(theme), getPuzzleStats()])
      setStats(s)
      setPuzzle(pickPuzzle(list, s.rating, new Set(s.seen)))
      setResult(null)
      setFeedback(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }
  useEffect(() => {
    next()
  }, [theme]) // eslint-disable-line react-hooks/exhaustive-deps

  // Aktuelle Puzzle-ID, damit eine späte Erklärung nicht beim nächsten Puzzle landet.
  const current = useRef<string | null>(null)
  current.current = puzzle?.id ?? null
  if (error) return <p className="muted">{error}</p>
  if (!puzzle || !stats) return <p className="muted">Lade Puzzle …</p>
  const color = puzzle.fen.split(' ')[1] === 'w' ? 'black' : 'white'
  const finishedAll = limit !== undefined && count.total >= limit

  const onResult = async (r: LineResult) => {
    setResult(r)
    const s = await recordPuzzle(puzzle, r.clean)
    await addXp(r.clean ? 10 : 3)
    setStats(s)
    setCount((c) => ({ solved: c.solved + (r.clean ? 1 : 0), total: c.total + 1 }))
  }

  return (
    <div className="train">
      <div className="train-board">
        <LineTrainer
          key={puzzle.id}
          fen={puzzle.fen}
          line={puzzle.moves}
          color={color}
          acceptAnyMate
          revealSignal={reveal}
          onResult={onResult}
          onWrong={(uci, expected, _ply, fen) => {
            const id = puzzle.id
            setFeedback('Nicht ganz. Stockfish schaut, was der Gegner darauf hätte …')
            void explainMove(fen, uci, expected).then((t) => { if (current.current === id) setFeedback(t) })
          }}
        />
      </div>
      <aside className="panel train-side">
        {onBack && <button className="link" onClick={onBack}>← Alle Motive</button>}
        <p className="muted">{THEME_NAMES[theme] ?? theme} · Puzzle {puzzle.rating} · Dein Rating {stats.rating}{limit ? ` · ${count.total}/${limit}` : ''}</p>
        <h2>{color === 'white' ? 'Weiß' : 'Schwarz'} am Zug: finde den besten Zug</h2>
        {!result && feedback && <div className="feedback bad"><p>{feedback}</p></div>}
        {result && (
          <div className={`feedback ${result.clean ? 'good' : ''}`}>
            <p>{result.clean ? 'Gelöst!' : result.solved ? 'Geschafft, aber mit Fehlversuch. Das zählt als nicht gelöst.' : 'Hier ist die Lösung. Merk dir das Muster.'}</p>
            <p className="muted">Motive: {puzzle.themes.filter((t) => THEME_NAMES[t]).map((t) => THEME_NAMES[t]).join(', ')}</p>
            {finishedAll ? (
              <button className="primary" onClick={() => onFinished?.(count.solved, count.total)}>Fertig</button>
            ) : (
              <button className="primary" onClick={next}><span className="emo">🧩</span>Nächstes Puzzle</button>
            )}
          </div>
        )}
        {!result && <div className="row"><button className="secondary" onClick={() => setReveal((n) => n + 1)}>Lösung zeigen</button></div>}
      </aside>
    </div>
  )
}
