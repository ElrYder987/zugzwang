// Roter Faden: führt Kapitel für Kapitel durch Lektionen, Übungen und Kapiteltests.
import { useEffect, useState } from 'react'
import { LineTrainer, type LineResult } from '../components/LineTrainer'
import { LESSONS } from '../lessons/content'
import { chapterDone, chapterProgress, chapterUnlocked, getPathState, nextStep, nodeDone, nodeTitle, PATH, recordNode, type PathNode, type PathState } from '../lib/path'
import { addXp, completeLesson, getProgress, type Progress } from '../lib/progress'
import { getPuzzleStats, loadTheme, pickPuzzle, recordPuzzle, THEME_NAMES, type Puzzle } from '../lib/puzzles'
import { LessonPlayer } from './LessonPlayer'
import { PuzzleSession } from './Puzzles'
import { DRILLS, Vision } from './Vision'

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
  const total = PATH.reduce((n, ch) => n + ch.nodes.length, 0)
  const doneAll = PATH.reduce((n, ch) => n + ch.nodes.filter((x) => nodeDone(x, state, progress)).length, 0)
  const jump = (id: string) => document.getElementById(`ch-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="pathmap">
      <aside className="pm-rail">
        <div className="pm-rail__card">
          <h1>Lernpfad</h1>
          <div className="pm-rail__total"><b>{doneAll}</b> von {total} Stationen</div>
          <div className="pm-bar"><i style={{ width: `${(100 * doneAll) / total}%` }} /></div>
          <ol className="pm-rail__list">
            {PATH.map((ch, i) => {
              const unlocked = chapterUnlocked(i, state)
              const done = chapterDone(ch, state)
              const pct = Math.round(100 * chapterProgress(ch, state, progress))
              const here = next?.chapter.id === ch.id
              return (
                <li key={ch.id}>
                  <button className={`pm-rail__ch pm-c${i % 4} ${here ? 'is-here' : ''} ${unlocked ? '' : 'is-locked'}`} onClick={() => jump(ch.id)}>
                    <span className="pm-rail__num">{done ? '✓' : unlocked ? i + 1 : <LockIcon />}</span>
                    <span className="pm-rail__text">
                      <b>{ch.title}</b>
                      <small>{ch.elo} · {pct}%</small>
                      <span className="pm-bar pm-bar--thin"><i style={{ width: `${pct}%` }} /></span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
          {next ? (
            <>
              <p className="pm-rail__next">Als Nächstes<b>{nodeTitle(next.node)}</b></p>
              <button className="primary big-btn pm-rail__go" onClick={() => setActive(next.node)}>Starten</button>
            </>
          ) : (
            <p className="feedback good">Alle Kapitel bestanden. Stark!</p>
          )}
          <p className="pm-rail__hint">Jedes Kapitel endet mit einem Test. Bestehst du ihn, öffnet sich das nächste. Kannst du ein Thema schon, mach direkt den Test.</p>
        </div>
      </aside>

      <div className="pm-worlds">
        {PATH.map((ch, i) => {
          const unlocked = chapterUnlocked(i, state)
          const done = chapterDone(ch, state)
          const pct = Math.round(100 * chapterProgress(ch, state, progress))
          const test = ch.nodes[ch.nodes.length - 1]
          const doneN = ch.nodes.filter((x) => nodeDone(x, state, progress)).length
          return (
            <section key={ch.id} id={`ch-${ch.id}`} className={`pm-world pm-c${i % 4} ${unlocked ? '' : 'is-locked'} ${done ? 'is-done' : ''}`}>
              <header className="pm-world__head">
                <img className="pm-world__art" src={`${import.meta.env.BASE_URL}pieces/celtic/${CHAPTER_ART[i % 4]}.svg`} alt="" />
                <div className="pm-world__title">
                  <span className="pm-world__eyebrow">Kapitel {i + 1} · {ch.elo}</span>
                  <h2>{ch.title}</h2>
                  <p>{ch.goal}</p>
                </div>
                <div className="pm-world__side">
                  <span className="pm-world__pct">{pct}%</span>
                  <small>{doneN} von {ch.nodes.length}</small>
                  {!unlocked && !done && <button className="pm-skip" onClick={() => setActive(test)}>Test direkt machen</button>}
                </div>
              </header>
              {unlocked || done ? (
                <Track nodes={ch.nodes} state={state} progress={progress} unlocked={unlocked} currentId={next?.node.id} onStart={setActive} />
              ) : (
                <div className="pm-locked">
                  <ol className="pm-locked__list">
                    {ch.nodes.map((n) => (
                      <li key={n.id} className={n.kind === 'test' ? 'is-test' : ''}>
                        <img src={`${import.meta.env.BASE_URL}pieces/celtic/${KIND_ICON[n.kind]}.svg`} alt="" />
                        <span>{n.kind === 'test' ? 'Kapiteltest' : nodeTitle(n)}</span>
                      </li>
                    ))}
                    <li className="pm-locked__more">+{ch.nodes.length - 5} weitere</li>
                  </ol>
                  <p className="pm-locked__note"><LockIcon /> Öffnet sich, sobald du den Test von Kapitel {i} bestehst. Kannst du das schon? Dann mach direkt den Test.</p>
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

const CHAPTER_ART = ['wP', 'wN', 'wR', 'wQ']
const KIND_ICON: Record<PathNode['kind'], string> = { lesson: 'wN', puzzles: 'wP', drill: 'wR', test: 'wK' }
const ROW = 108
const TEST_ROW = 150

/** Waagerechte Lage der Station i zwischen -1 und 1: ein ruhiger, geschwungener Weg. */
const sway = (i: number) => Math.sin(i * 0.95 + 0.7)

function nodeInfo(n: PathNode): { text: string; minutes: number } {
  if (n.kind === 'lesson') {
    const l = LESSONS.find((x) => x.id === n.lesson)
    return { text: l?.summary ?? '', minutes: Math.max(3, Math.round((l?.steps.length ?? 4) * 0.8)) }
  }
  if (n.kind === 'puzzles') return { text: `${n.count} Aufgaben zum Motiv ${THEME_NAMES[n.theme] ?? n.title}. Bestanden ab ${n.pass} richtigen.`, minutes: n.count }
  if (n.kind === 'drill') return { text: DRILLS.find((d) => d.id === n.drill)?.text ?? 'Brettblick-Übung.', minutes: 3 }
  return { text: `${n.count} gemischte Aufgaben aus diesem Kapitel${n.review.length ? ' und Wiederholung' : ''}. Bestanden ab ${n.pass} richtigen.`, minutes: Math.round(n.count * 1.5) }
}

function Track({ nodes, state, progress, unlocked, currentId, onStart }: {
  nodes: PathNode[]; state: PathState; progress: Progress; unlocked: boolean; currentId?: string; onStart: (n: PathNode) => void
}) {
  // Punkte in Prozent der Breite (x) und Pixeln (y); der Test sitzt mittig am Ende.
  const pts = nodes.map((_, k) => {
    const last = k === nodes.length - 1
    return { x: last ? 50 : 50 + sway(k) * 24, y: 104 + k * ROW + (last ? TEST_ROW - ROW : 0) }
  })
  const height = pts[pts.length - 1].y + 150
  const seg = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const my = (a.y + b.y) / 2
    return `M ${a.x} ${a.y} C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${b.y}`
  }
  const doneFlags = nodes.map((n) => nodeDone(n, state, progress))
  return (
    <div className="pm-track" style={{ height }}>
      <svg className="pm-road" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden>
        {pts.slice(1).map((p, k) => (
          <g key={k}>
            <path d={seg(pts[k], p)} className="pm-road__base" vectorEffect="non-scaling-stroke" />
            <path d={seg(pts[k], p)} className={`pm-road__line ${doneFlags[k] ? 'is-done' : ''}`} vectorEffect="non-scaling-stroke" />
          </g>
        ))}
      </svg>
      {nodes.map((n, k) => {
        const d = doneFlags[k]
        const r = state[n.id]
        const current = currentId === n.id
        const locked = !unlocked && n.kind !== 'test'
        const isTest = n.kind === 'test'
        const side = isTest ? 'below' : pts[k].x >= 50 ? 'left' : 'right'
        const info = nodeInfo(n)
        return (
          <div
            key={n.id}
            className={`pm-stop pm-stop--${n.kind} ${d ? 'is-done' : ''} ${current ? 'is-current' : ''} ${locked ? 'is-locked' : ''} pm-stop--${side}`}
            style={{ left: `${pts[k].x}%`, top: pts[k].y }}
          >
            {current && <span className="pm-bubble">Start</span>}
            <button className="pm-stop__btn" disabled={locked} onClick={() => onStart(n)} aria-label={`${nodeTitle(n)} starten`}>
              {d && !isTest ? <span className="pm-stop__check">✓</span> : <img src={`${import.meta.env.BASE_URL}pieces/celtic/${KIND_ICON[n.kind]}.svg`} alt="" />}
              {locked && <span className="pm-stop__lock"><LockIcon /></span>}
            </button>
            <div className="pm-card" onClick={() => !locked && onStart(n)}>
              <span className="pm-card__kind">{isTest ? `${n.count} Aufgaben, ${n.pass} richtig nötig` : KIND_LABEL[n.kind]} · {info.minutes} Min{r?.total ? ` · ${r.score}/${r.total}` : ''}</span>
              <b>{nodeTitle(n)}</b>
              <span className="pm-card__more">{info.text}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function LockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M7 10V7a5 5 0 0 1 10 0v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h1Zm2 0h6V7a3 3 0 0 0-6 0v3Z" />
    </svg>
  )
}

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
