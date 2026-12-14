// Taktik-Training mit Lichess-Puzzles nach Motiv und eigenem Puzzle-Rating.
import type { Hint } from '../lib/hint'
import { useEffect, useRef, useState } from 'react'
import { LineTrainer, type LineResult } from '../components/LineTrainer'
import type { View } from '../App'
import { addXp } from '../lib/progress'
import { explainMove } from '../lib/explainEngine'
import { getPuzzleStats, loadIndex, loadTheme, masteryOf, pickPuzzle, recordPuzzle, THEME_NAMES, type Puzzle, type PuzzleStats } from '../lib/puzzles'
import { Board } from '../components/Board'
import { ToMove } from '../components/ToMove'
import { useKeys } from '../lib/useKeys'

const GROUPS: { title: string; themes: string[] }[] = [
  { title: 'Grundmotive', themes: ['hangingPiece', 'fork', 'pin', 'skewer', 'discoveredAttack', 'trappedPiece', 'xRayAttack'] },
  { title: 'Checkmate finden', themes: ['mateIn1', 'mateIn2', 'mateIn3', 'backRankMate', 'doubleCheck', 'exposedKing', 'kingsideAttack'] },
  { title: 'Mate-Muster', themes: ['smotheredMate', 'anastasiaMate', 'arabianMate', 'bodenMate', 'hookMate', 'dovetailMate'] },
  { title: 'Fortgeschritten', themes: ['deflection', 'attraction', 'sacrifice', 'capturingDefender', 'intermezzo', 'quietMove', 'clearance', 'defensiveMove', 'zugzwang'] },
  { title: 'Nach Phase', themes: ['opening', 'middlegame', 'endgame', 'pawnEndgame', 'rookEndgame', 'queenEndgame', 'knightEndgame', 'bishopEndgame', 'advancedPawn', 'promotion'] },
]

const THEME_TEXT: Record<string, string> = {
  hangingPiece: 'Eine Figur ist ungedeckt. Nimm sie.',
  fork: 'Eine Figur greift zwei Ziele gleichzeitig an.',
  pin: 'Die vordere Figur kann nicht weg, ohne Wertvolleres freizugeben.',
  skewer: 'Die wertvolle Figur muss weg, dahinter fällt eine andere.',
  discoveredAttack: 'Eine Figur zieht weg und öffnet die Linie für eine andere.',
  trappedPiece: 'Eine Figur hat kein sicheres Feld mehr.',
  mateIn1: 'Ein Zug, und es ist Checkmate.',
  mateIn2: 'Zwei Züge bis Checkmate. Check zuerst prüfen.',
  mateIn3: 'Drei Züge bis Checkmate. Rechne alle Antworten durch.',
  backRankMate: 'Der King steckt hinter seinen eigenen Pawns fest.',
  doubleCheck: 'Zwei Figuren geben gleichzeitig Check. Nur der King kann ziehen.',
  deflection: 'Lenk den Verteidiger von seiner Aufgabe ab.',
  attraction: 'Lock den King oder eine Figur auf ein schlechtes Feld.',
  sacrifice: 'Gib Material, um mehr zu bekommen.',
  defensiveMove: 'Finde den Zug, der die Drohung des Gegners stoppt.',
  endgame: 'Wenig Material, jeder Zug zählt.',
  promotion: 'Bring einen Pawn durch zur Queen.',
}

function Overview({ index, stats, onStart }: { index: Record<string, number>; stats: PuzzleStats | null; onStart: (t: string) => void }) {
  const [pick, setPick] = useState<string | null>(null)
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  const [preview, setPreview] = useState<Puzzle | null>(null)
  const groups = GROUPS.map((g) => ({ ...g, themes: g.themes.filter((t) => index[t]) })).filter((g) => g.themes.length)
  const all = groups.flatMap((g) => g.themes)
  const rate = (t: string) => { const s = stats?.themes[t]; return s && s.tried ? s.solved / s.tried : null }
  // Empfehlung: Grundmotiv mit den wenigsten Versuchen, bei Gleichstand das schwächste.
  const recommended = groups[0]?.themes.slice().sort((a, b) => (stats?.themes[a]?.tried ?? 0) - (stats?.themes[b]?.tried ?? 0) || (rate(a) ?? 0) - (rate(b) ?? 0))[0]
  const sel = pick ?? recommended ?? all[0]
  useEffect(() => {
    if (!sel) return
    let alive = true
    loadTheme(sel).then((list) => { if (alive) setPreview(list[0] ?? null) })
    return () => { alive = false }
  }, [sel])
  if (!sel) return <section className="panel hero"><h1>Taktik</h1><p className="muted">Puzzles werden geladen …</p></section>
  const shownGroup = openGroup ?? groups.find((g) => g.themes.includes(sel))?.title
  const s = stats?.themes[sel]
  const toMove = preview && preview.fen.split(' ')[1] === 'w' ? 'black' : 'white'
  return (
    <div className="train train--preview">
      <div className="train-board">
        <Board fen={preview?.fen ?? '8/8/8/8/8/8/8/8 w - - 0 1'} orientation={toMove} />
      </div>
      <aside className="panel train-side og-side">
        <div className="pz-head">
          <h1 className="og-title">Taktik</h1>
          {stats && <span className="pz-rating"><b>{stats.rating}</b><small>Taktik-Wertung</small></span>}
        </div>
        <div className="og-body">
          <div className="og-current">
            <small>{sel === recommended && !pick ? 'Empfohlen für dich' : groups.find((g) => g.themes.includes(sel))?.title}</small>
            <b>{THEME_NAMES[sel]}</b>
            {THEME_TEXT[sel] && <p className="op-idea">{THEME_TEXT[sel]}</p>}
            <small>{index[sel]} Aufgaben{s?.tried ? ` · ${s.solved} von ${s.tried} gelöst` : ' · noch nicht geübt'}</small>
            <Pips level={masteryOf(s)} />
          </div>
          <button className="primary big-btn og-go" onClick={() => onStart(sel)}>Starten</button>
          <p className="muted og-tip">Erst zieht der Gegner, dann bist du dran. Die Aufgaben passen sich deiner Wertung an.</p>
          <div className="op-groups">
            {groups.map((g) => {
              const open = g.title === shownGroup
              return (
                <div key={g.title} className={`op-group ${open ? 'open' : ''}`}>
                  <button className="op-group-head" aria-expanded={open} onClick={() => setOpenGroup(open ? '' : g.title)}>
                    <span>{g.title}</span>
                    <small>{g.themes.length}</small>
                    <i aria-hidden>›</i>
                  </button>
                  {open && (
                    <ol className="og-list pz-list">
                      {g.themes.map((t) => {
                        const r = rate(t)
                        return (
                          <li key={t}>
                            <button className={`og-row pz-row ${t === sel ? 'on' : ''}`} onClick={() => setPick(t)} onDoubleClick={() => onStart(t)}>
                              <span>
                                <b>{THEME_NAMES[t]}</b>
                                <small>{stats?.themes[t]?.tried ? `${Math.round(100 * (r ?? 0))} % von ${stats.themes[t].tried}` : `${index[t]} Aufgaben`}</small>
                              </span>
                              <Pips level={masteryOf(stats?.themes[t])} />
                            </button>
                          </li>
                        )
                      })}
                    </ol>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </aside>
    </div>
  )
}

function Pips({ level }: { level: number }) {
  return <span className="pz-pips" title={`Beherrschung ${level} von 5`}>{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < level ? 'on' : ''} />)}</span>
}

export function Puzzles({ initialTheme, onFinished, limit }: { initialTheme?: string; onFinished?: (solved: number, total: number) => void; limit?: number; onOpen?: (v: View) => void }) {
  const [index, setIndex] = useState<Record<string, number>>({})
  const [theme, setTheme] = useState<string | null>(initialTheme ?? null)
  const [stats, setStats] = useState<PuzzleStats | null>(null)

  useEffect(() => {
    loadIndex().then(setIndex)
    getPuzzleStats().then(setStats)
  }, [])

  if (!theme) return <Overview index={index} stats={stats} onStart={setTheme} />
  return <PuzzleSession theme={theme} onBack={() => setTheme(null)} limit={limit} onFinished={onFinished} />
}

export function PuzzleSession({ theme, onBack, limit, onFinished, easier = 0, intro }: { theme: string; onBack?: () => void; /** Kurzer Text in der Seitenleiste (z. B. Lektionsschritt) */ intro?: React.ReactNode; limit?: number; onFinished?: (solved: number, total: number) => void; /** Aufgaben so viele Punkte unter deiner Wertung (z. B. zum Aufwärmen) */ easier?: number }) {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [stats, setStats] = useState<PuzzleStats | null>(null)
  const [result, setResult] = useState<LineResult | null>(null)
  const [reveal, setReveal] = useState(0)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [hintSig, setHintSig] = useState(0)
  const [shown, setShown] = useState(false)
  const [hint, setHint] = useState<Hint | null>(null)
  const [count, setCount] = useState({ solved: 0, total: 0 })
  const [error, setError] = useState<string | null>(null)

  const next = async () => {
    try {
      const [list, s] = await Promise.all([loadTheme(theme), getPuzzleStats()])
      setStats(s)
      setPuzzle(pickPuzzle(list, s.rating - easier, new Set(s.seen)))
      setResult(null)
      setFeedback(null)
      setHint(null)
      setShown(false)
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
  useKeys({
    h: !result && (hint?.level ?? 0) < 2 && (() => setHintSig((n) => n + 1)),
    l: !result && (() => { setShown(true); setReveal((n) => n + 1) }),
    Enter: result && (() => (limit !== undefined && count.total >= limit ? onFinished?.(count.solved, count.total) : next())),
  })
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
          hintSignal={hintSig}
          onHint={(h) => { setHint(h); if (!h) setShown(false) }}
          onResult={onResult}
          onWrong={(uci, expected, _ply, fen) => {
            const id = puzzle.id
            setFeedback('Nicht ganz. Stockfish schaut, was der Gegner darauf hätte …')
            void explainMove(fen, uci, expected).then((t) => { if (current.current === id) setFeedback(t) })
          }}
        />
      </div>
      <aside className="panel train-side og-side">
        {onBack && <button className="link sp-back" onClick={onBack}>← Alle Motive</button>}
        <ToMove color={color} task="Finde den besten Zug" state={result ? (result.clean ? 'good' : 'bad') : feedback ? 'bad' : null} />
        {intro && !result && <div className="pz-intro">{intro}</div>}
        <p className="muted pz-meta">{THEME_NAMES[theme] ?? theme} · Aufgabe {puzzle.rating} · deine Wertung {stats.rating}</p>
        {!result && feedback && <div className="feedback bad"><p>{feedback}</p></div>}
        {result && (
          <div className={`feedback ${result.clean ? 'good' : ''}`}>
            <p>{result.clean ? 'Gelöst!' : result.solved ? (result.mistakes ? 'Geschafft, aber mit Fehlversuch. Das zählt als nicht gelöst.' : 'Mit Tipp geschafft. Für die Wertung zählt nur ohne Tipp.') : 'Hier ist die Lösung. Merk dir das Muster.'}</p>
            <p className="muted">Motive: {puzzle.themes.filter((t) => THEME_NAMES[t] && !['opening', 'middlegame', 'endgame'].includes(t)).map((t) => THEME_NAMES[t]).join(', ')}</p>
            {finishedAll ? (
              <button className="primary" onClick={() => onFinished?.(count.solved, count.total)}>Fertig</button>
            ) : (
              <button className="primary" onClick={next}>Nächste Aufgabe</button>
            )}
          </div>
        )}
        {!result && shown && <div className="feedback"><p>Der grüne Pfeil zeigt den Zug. Spiel ihn nach, damit sich das Muster einprägt.</p></div>}
        {!result && hint && !shown && <div className="feedback"><p><strong>Tipp:</strong> {hint.text}</p></div>}
        {limit ? <div className="og-progress pz-count"><span><b>{count.total}</b> von {limit}</span><span className="og-bar"><i style={{ width: `${(100 * count.total) / limit}%` }} /></span></div> : null}
        {!result && (
          <div className="row pz-actions">
            {(hint?.level ?? 0) < 2 && <button className="secondary" onClick={() => setHintSig((n) => n + 1)}>{hint ? 'Noch ein Tipp' : 'Tipp'}</button>}
            <button className="link" onClick={() => { setShown(true); setReveal((n) => n + 1) }}>Lösung zeigen</button>
          </div>
        )}
        <p className="kbd-hint">Tasten: <kbd>H</kbd> Tipp · <kbd>L</kbd> Lösung · <kbd>Enter</kbd> weiter</p>
      </aside>
    </div>
  )
}
