// Roter Faden: führt Kapitel für Kapitel durch Lektionen, Übungen und Kapiteltests.
import { useEffect, useState } from 'react'
import { LineTrainer, type LineResult } from '../components/LineTrainer'
import { LESSONS } from '../lessons/content'
import { chapterDone, chapterProgress, chapterUnlocked, getPathState, nextStep, nodeDone, nodeTitle, PATH, recordNode, type PathNode, type PathState } from '../lib/path'
import { addXp, completeLesson, getProgress, type Progress } from '../lib/progress'
import { getPuzzleStats, loadTheme, pickPuzzle, recordPuzzle, THEME_NAMES, type Puzzle } from '../lib/puzzles'
import { LessonPlayer } from './LessonPlayer'
import { PuzzleSession } from './Puzzles'
import { Vision } from './Vision'

const KIND_LABEL: Record<PathNode['kind'], string> = { lesson: 'Lektion', puzzles: 'Übung', drill: 'Brettblick', test: 'Test' }

export function Path() {
  const [state, setState] = useState<PathState | null>(null)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [active, setActive] = useState<PathNode | null>(null)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    getPathState().then(setState)
    getProgress().then(setProgress)
  }, [refresh])

  if (!state || !progress) return <p className="muted">Lade Lernpfad …</p>
  const close = () => { setActive(null); setRefresh((n) => n + 1); window.scrollTo(0, 0) }

  if (active) return <NodeRunner node={active} onClose={close} />

  const next = nextStep(state, progress)
  return (
    <div className="pathmap">
      <section className="panel hero">
        <div>
          <span className="eyebrow">Roter Faden</span>
          <h1>Dein Lernpfad</h1>
          <p className="muted">Vier Kapitel, vom sicheren Spiel bis zur Strategie. Am Ende jedes Kapitels wartet ein Test. Bestehst du ihn, geht der Weg weiter.</p>
        </div>
        {next ? (
          <button className="primary big-btn" onClick={() => setActive(next.node)}>Weiter: {nodeTitle(next.node)}</button>
        ) : (
          <p className="feedback good">Alle Kapitel bestanden. Stark!</p>
        )}
      </section>
      {PATH.map((ch, i) => {
        const unlocked = chapterUnlocked(i, state)
        const done = chapterDone(ch, state)
        const pct = Math.round(100 * chapterProgress(ch, state, progress))
        const test = ch.nodes[ch.nodes.length - 1]
        return (
          <section key={ch.id} className={`pm-chapter pm-chapter--${i % 4} ${unlocked ? '' : 'locked'} ${done ? 'done' : ''}`}>
            <header className="pm-head">
              <div>
                <span className="pm-head__eyebrow">Kapitel {i + 1} · {ch.elo}</span>
                <h2>{ch.title}{done && ' ✓'}</h2>
                <p>{ch.goal}</p>
              </div>
              <div className="pm-head__side">
                <span className="pm-head__pct">{pct}%</span>
                {!unlocked && !done && <button className="secondary" onClick={() => setActive(test)}>Kann ich schon: zum Test</button>}
              </div>
            </header>
            <ol className="pm-nodes">
              {ch.nodes.map((n, k) => {
                const d = nodeDone(n, state, progress)
                const r = state[n.id]
                const current = next?.node.id === n.id
                const off = PATH_OFFSETS[k % PATH_OFFSETS.length]
                const disabled = !unlocked && n.kind !== 'test'
                return (
                  <li key={n.id} className={`pm-node pm-node--${n.kind} ${d ? 'done' : ''} ${current ? 'current' : ''} ${disabled ? 'locked' : ''}`} style={{ ['--off' as string]: `${off}px` }}>
                    {current && <span className="pm-bubble">Start</span>}
                    <button disabled={disabled} onClick={() => setActive(n)} aria-label={`${nodeTitle(n)} (${KIND_LABEL[n.kind]})`}>
                      <span className="pm-node__icon">{d && n.kind !== 'test' ? '✓' : <img src={`${import.meta.env.BASE_URL}pieces/celtic/${KIND_ICON[n.kind]}.svg`} alt="" />}</span>
                    </button>
                    <span className="pm-node__label">
                      <b>{nodeTitle(n)}</b>
                      <small>{KIND_LABEL[n.kind]}{r?.total ? ` · ${r.score}/${r.total}` : ''}</small>
                    </span>
                  </li>
                )
              })}
            </ol>
          </section>
        )
      })}
    </div>
  )
}

/** Seitlicher Versatz der Stationen: ergibt einen geschwungenen Weg wie bei Duolingo. */
const PATH_OFFSETS = [0, 70, 118, 70, 0, -70, -118, -70]
const KIND_ICON: Record<PathNode['kind'], string> = { lesson: 'wN', puzzles: 'wP', drill: 'wR', test: 'wK' }

function NodeRunner({ node, onClose }: { node: PathNode; onClose: () => void }) {
  if (node.kind === 'lesson') {
    const lesson = LESSONS.find((l) => l.id === node.lesson)
    if (!lesson) return null
    return (
      <LessonPlayer
        lesson={lesson}
        onBack={onClose}
        onDone={async () => {
          await completeLesson(lesson.id)
          await recordNode(node.id, { passed: true })
          onClose()
        }}
      />
    )
  }
  if (node.kind === 'drill') {
    return <Vision initial={node.drill} onFinished={async () => { await recordNode(node.id, { passed: true }); onClose() }} />
  }
  if (node.kind === 'puzzles') {
    return <PuzzleStep node={node} onClose={onClose} />
  }
  return <ChapterTest node={node} onClose={onClose} />
}

function PuzzleStep({ node, onClose }: { node: Extract<PathNode, { kind: 'puzzles' }>; onClose: () => void }) {
  const [result, setResult] = useState<{ solved: number; total: number } | null>(null)
  if (result) {
    const passed = result.solved >= node.pass
    return (
      <div className="panel center">
        <div className="big">{result.solved}/{result.total}</div>
        <p>{passed ? 'Bestanden! Weiter im Lernpfad.' : `Für diesen Schritt brauchst du ${node.pass} von ${node.count}. Schau dir die Lösungen in Ruhe an und versuch es nochmal.`}</p>
        <button className="primary" onClick={onClose}>Zum Lernpfad</button>
      </div>
    )
  }
  return (
    <div>
      <div className="panel"><button className="link" onClick={onClose}>← Lernpfad</button><h2 style={{ marginTop: 8 }}>{node.title}</h2><p className="muted">{node.pass} von {node.count} ohne Fehlversuch lösen.</p></div>
      <PuzzleSession theme={node.theme} limit={node.count} onFinished={async (solved, total) => {
        await recordNode(node.id, { passed: solved >= node.pass, score: solved, total })
        setResult({ solved, total })
      }} />
    </div>
  )
}

/** Wählt die Testaufgaben: Kapitelmotive plus etwas Wiederholung aus früheren Kapiteln. */
async function buildTest(node: Extract<PathNode, { kind: 'test' }>): Promise<Puzzle[]> {
  const stats = await getPuzzleStats()
  const target = Math.max(700, stats.rating - 100)
  const reviewCount = node.review.length ? Math.min(3, Math.floor(node.count / 4)) : 0
  const plan: string[] = []
  for (let i = 0; plan.length < node.count - reviewCount; i++) plan.push(node.themes[i % node.themes.length])
  for (let i = 0; i < reviewCount; i++) plan.push(node.review[i % node.review.length])
  const used = new Set<string>()
  const out: Puzzle[] = []
  for (const theme of plan) {
    const list = await loadTheme(theme).catch(() => [] as Puzzle[])
    const p = pickPuzzle(list.filter((x) => !used.has(x.id)), target, new Set())
    if (p) {
      used.add(p.id)
      out.push({ ...p, themes: [theme, ...p.themes.filter((t) => t !== theme)] })
    }
  }
  return out.sort(() => Math.random() - 0.5)
}

function ChapterTest({ node, onClose }: { node: Extract<PathNode, { kind: 'test' }>; onClose: () => void }) {
  const [puzzles, setPuzzles] = useState<Puzzle[] | null>(null)
  const [i, setI] = useState(0)
  const [results, setResults] = useState<boolean[]>([])
  const [current, setCurrent] = useState<LineResult | null>(null)
  const [finished, setFinished] = useState(false)

  useEffect(() => {
    buildTest(node).then(setPuzzles)
  }, [node])

  if (!puzzles) return <p className="muted">Stelle den Test zusammen …</p>
  if (!puzzles.length) return <div className="panel"><p className="muted">Keine Aufgaben gefunden.</p><button className="primary" onClick={onClose}>Zurück</button></div>
  const need = Math.ceil((node.pass / node.count) * puzzles.length)

  if (finished) {
    const score = results.filter(Boolean).length
    const passed = score >= need
    const missed = puzzles.filter((_, k) => !results[k]).map((p) => THEME_NAMES[p.themes[0]] ?? p.themes[0])
    const weak = [...new Set(missed)]
    return (
      <div className="panel center">
        <span className="eyebrow">Kapiteltest</span>
        <div className="big">{score}/{puzzles.length}</div>
        <h2>{passed ? 'Bestanden! Das nächste Kapitel ist frei.' : 'Noch nicht ganz.'}</h2>
        <p>{passed ? 'Die Muster sitzen. Sie kommen in späteren Tests trotzdem wieder, damit sie nicht verblassen.' : `Du brauchst ${need} von ${puzzles.length}.`}</p>
        {weak.length > 0 && <p className="muted">Übe noch: {weak.join(', ')}.</p>}
        <button className="primary" onClick={onClose}>Zum Lernpfad</button>
      </div>
    )
  }

  const p = puzzles[i]
  const color = p.fen.split(' ')[1] === 'w' ? 'black' : 'white'
  const onResult = async (r: LineResult) => {
    if (current) return
    setCurrent(r)
    await recordPuzzle(p, r.clean)
  }
  // Im Test zählt nur der erste Versuch: ein falscher Zug beendet die Aufgabe.
  const fail = async () => {
    if (current) return
    setCurrent({ solved: false, clean: false, mistakes: 1 })
    await recordPuzzle(p, false)
  }
  const next = async () => {
    const res = [...results, !!current?.clean]
    setResults(res)
    setCurrent(null)
    if (i + 1 >= puzzles.length) {
      const score = res.filter(Boolean).length
      const passed = score >= need
      await recordNode(node.id, { passed, score, total: puzzles.length })
      await addXp(passed ? 100 : 20)
      setFinished(true)
    } else setI(i + 1)
  }
  return (
    <div className="train">
      <div className="train-board">
        <LineTrainer key={p.id} fen={p.fen} line={p.moves} color={color} acceptAnyMate onResult={onResult} onWrong={fail} revealSignal={current && !current.clean ? 1 : 0} />
      </div>
      <aside className="panel train-side">
        <button className="link" onClick={onClose}>← Abbrechen</button>
        <p className="muted">Kapiteltest · Aufgabe {i + 1} von {puzzles.length} · {results.filter(Boolean).length} richtig</p>
        <h2>{color === 'white' ? 'Weiß' : 'Schwarz'} am Zug</h2>
        <p className="muted">Kein Hinweis, kein Motiv. Wie in einer echten Partie: Du musst selbst sehen, was los ist.</p>
        {!current && <button className="secondary" onClick={fail}>Ich sehe es nicht</button>}
        {current && (
          <div className={`feedback ${current.clean ? 'good' : 'bad'}`}>
            <p>{current.clean ? 'Richtig.' : `Leider falsch. Der grüne Pfeil zeigt die Lösung. Motiv: ${THEME_NAMES[p.themes[0]] ?? 'Taktik'}.`}</p>
            <button className="primary" onClick={next}>{i + 1 >= puzzles.length ? 'Auswerten' : 'Weiter'}</button>
          </div>
        )}
      </aside>
    </div>
  )
}
