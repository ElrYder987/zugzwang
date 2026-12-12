// Lernpfad: führt Kapitel für Kapitel durch Lektionen, Übungen und Kapiteltests.
import { useEffect, useRef, useState } from 'react'
import { LineTrainer, type LineResult } from '../components/LineTrainer'
import { LESSONS } from '../lessons/content'
import { chapterDone, chapterProgress, chapterUnlocked, getPathState, nextStep, nodeDone, nodeTitle, PATH, recordNode, type PathNode, type PathState } from '../lib/path'
import { addXp, completeLesson, getProgress, type Progress } from '../lib/progress'
import { getPuzzleStats, loadTheme, pickPuzzle, recordPuzzle, THEME_NAMES, type Puzzle } from '../lib/puzzles'
import { LessonPlayer } from './LessonPlayer'
import { PuzzleSession } from './Puzzles'
import { DRILLS, Vision } from './Vision'

const KIND_LABEL: Record<PathNode['kind'], string> = { lesson: 'Lektion', puzzles: 'Übung', drill: 'Brettblick', test: 'Test' }

export function Path({ onNodeDone, onAbort, autoStart }: { onNodeDone?: () => void; onAbort?: () => void; autoStart?: boolean } = {}) {
  const [state, setState] = useState<PathState | null>(null)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [active, setActive] = useState<PathNode | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [listOpen, setListOpen] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const autoDone = useRef(false)

  useEffect(() => {
    getPathState().then(setState)
    getProgress().then(setProgress)
  }, [refresh])

  // Beim Öffnen zur aktuellen Station scrollen
  useEffect(() => {
    if (!state || active) return
    const el = document.querySelector('.iso-tile.is-current')
    if (el) el.scrollIntoView({ block: 'center' })
  }, [state, active])

  // Aus dem Tagesplan: die nächste Station direkt starten statt erst die Karte zu zeigen
  useEffect(() => {
    if (!autoStart || autoDone.current || !state || !progress) return
    autoDone.current = true
    const n = nextStep(state, progress)
    if (n) setActive(n.node)
  }, [autoStart, state, progress])

  if (!state || !progress) return <p className="muted">Lade Lernpfad …</p>
  const close = async () => {
    const node = active
    const [st, pr] = await Promise.all([getPathState(), getProgress()])
    setActive(null)
    setRefresh((n) => n + 1)
    // Nur abhaken, wenn die Station wirklich geschafft ist; Abbrechen führt zurück
    if (node && nodeDone(node, st, pr)) onNodeDone?.()
    else if (autoStart) onAbort?.()
  }
  if (active) return <NodeRunner node={active} onClose={close} backLabel={autoStart ? 'Heute trainieren' : 'Lernpfad'} />

  const next = nextStep(state, progress)
  const total = PATH.reduce((n, ch) => n + ch.nodes.length, 0)
  const doneAll = PATH.reduce((n, ch) => n + ch.nodes.filter((x) => nodeDone(x, state, progress)).length, 0)

  // Ausgewählte Station: per Klick gewählt, sonst die nächste
  const all = PATH.flatMap((ch, ci) => ch.nodes.map((n) => ({ n, ci, ch })))
  const sel = all.find((x) => x.n.id === selected) ?? (next ? all.find((x) => x.n.id === next.node.id) : all[all.length - 1])!
  const selLocked = !chapterUnlocked(sel.ci, state) && sel.n.kind !== 'test'
  const selInfo = nodeInfo(sel.n)
  const selDone = nodeDone(sel.n, state, progress)

  const jump = (id: string) => {
    setListOpen(false)
    document.getElementById(`ch-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const chapterList = (
    <ol className="pm-rail__list">
      {PATH.map((ch, i) => {
        const unlocked = chapterUnlocked(i, state)
        const done = chapterDone(ch, state)
        const pct = Math.round(100 * chapterProgress(ch, state, progress))
        const here = sel.ch.id === ch.id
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
  )

  return (
    <div className="pathmap">
      <aside className="pm-rail">
        <div className="pm-rail__card">
          <h1>Lernpfad</h1>
          <div className="pm-rail__total"><b>{doneAll}</b> von {total} Stationen</div>
          <div className="pm-bar"><i style={{ width: `${(100 * doneAll) / total}%` }} /></div>
          {chapterList}
          <p className="pm-rail__hint">Jedes Kapitel endet mit einem Test. Bestehst du ihn, geht es im nächsten Kapitel weiter. Kannst du ein Thema schon, mach direkt den Test.</p>
        </div>
      </aside>

      <div className={`iso-col pm-c${sel.ci % 4}`}>
        <div className="iso-coach">
          <span className="iso-coach__avatar"><img src={`${import.meta.env.BASE_URL}pieces/celtic/wN.svg`} alt="" /></span>
          <div className="iso-coach__bubble">
            <small>{KIND_LABEL[sel.n.kind]} · {selInfo.minutes} Min{selDone ? ' · erledigt' : ''}</small>
            <b>{nodeTitle(sel.n)}</b>
            <span>{selLocked ? `Gesperrt. Bestehe zuerst den Test von Kapitel ${sel.ci}.` : selInfo.text}</span>
          </div>
        </div>

        <IsoMap state={state} progress={progress} currentId={next?.node.id} selectedId={sel.n.id} onSelect={setSelected} onStart={setActive} />

        <div className="iso-bar">
          {listOpen && <div className="iso-bar__list">{chapterList}</div>}
          <button className="iso-bar__menu" onClick={() => setListOpen((o) => !o)} aria-label="Kapitel anzeigen" aria-expanded={listOpen}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden><circle cx="4" cy="6" r="2" /><circle cx="4" cy="12" r="2" /><circle cx="4" cy="18" r="2" /><rect x="9" y="5" width="12" height="2.4" rx="1.2" /><rect x="9" y="10.8" width="12" height="2.4" rx="1.2" /><rect x="9" y="16.6" width="12" height="2.4" rx="1.2" /></svg>
          </button>
          <div className="iso-bar__text">
            <small>Kapitel {sel.ci + 1} · {sel.ch.title}</small>
            <b>{nodeTitle(sel.n)}</b>
          </div>
          <button className="primary big-btn iso-bar__go" disabled={selLocked} onClick={() => setActive(sel.n)}>
            {selLocked ? 'Gesperrt' : selDone ? 'Wiederholen' : 'Starten'}
          </button>
        </div>
      </div>
    </div>
  )
}

const KIND_GLYPH: Record<PathNode['kind'], string> = {
  // eigene, einfache Symbole: Doktorhut, Puzzleteil, Auge, Pokal
  lesson: 'M12 3 1 8.5 12 14l9-4.5V16h2V8.5L12 3Zm-6 9.2V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-3.8L12 15l-6-2.8Z',
  puzzles: 'M10 3a2 2 0 0 1 2 2v1h4a1 1 0 0 1 1 1v4h1a2 2 0 1 1 0 4h-1v4a1 1 0 0 1-1 1h-4v-1a2 2 0 1 0-4 0v1H4a1 1 0 0 1-1-1v-4h1a2 2 0 1 0 0-4H3V7a1 1 0 0 1 1-1h4V5a2 2 0 0 1 2-2Z',
  drill: 'M12 5c5 0 9 4.5 10 7-1 2.5-5 7-10 7S3 14.5 2 12c1-2.5 5-7 10-7Zm0 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z',
  test: 'M6 3h12v2h3v3a5 5 0 0 1-4.6 5A6 6 0 0 1 13 16.9V19h4v2H7v-2h4v-2.1A6 6 0 0 1 7.6 13 5 5 0 0 1 3 8V5h3V3Zm0 4H5v1a3 3 0 0 0 1.3 2.5A6 6 0 0 1 6 9V7Zm12 0v2c0 .5 0 1-.2 1.5A3 3 0 0 0 19 8V7h-1Z',
}
const CHECK = 'M9.5 16.2 5.3 12l-1.8 1.8 6 6 11-11-1.8-1.8z'
const LOCK = 'M7 10V7a5 5 0 0 1 10 0v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h1Zm2 0h6V7a3 3 0 0 0-6 0v3Z'
const DECO = ['wP', 'wQ', 'wR', 'bN', 'wB', 'bP', 'wK', 'bR']

// Isometrisches Brett: Rautenzelle W×H, jede Station eine Zeile tiefer und eine halbe Zelle seitlich versetzt.
const W = 112
const H = 64
const D = 14
const STEP = H / 2
const ZIG = [0, 1, 0, -1]
const GAP = 6 // Zeilen zwischen zwei Kapiteln für das Kapitelschild

function IsoMap({ state, progress, currentId, selectedId, onSelect, onStart }: {
  state: PathState; progress: Progress; currentId?: string; selectedId: string; onSelect: (id: string) => void; onStart: (n: PathNode) => void
}) {
  type Stop = { n: PathNode; ci: number; row: number; col: number; done: boolean; locked: boolean }
  const stops: Stop[] = []
  const banners: { ci: number; row: number }[] = []
  let row = 1
  PATH.forEach((ch, ci) => {
    banners.push({ ci, row })
    row += 4
    const unlocked = chapterUnlocked(ci, state)
    ch.nodes.forEach((n) => {
      stops.push({ n, ci, row, col: ZIG[row % 4], done: nodeDone(n, state, progress), locked: !unlocked && n.kind !== 'test' })
      row += 1
    })
    row += GAP - 4
  })
  const rows = row + 2
  const height = rows * STEP + H
  const chapterOfRow = (r: number) => {
    let ci = 0
    for (const b of banners) if (r >= b.row - 1) ci = b.ci
    return ci
  }
  // Hintergrund: Rauten mit (x + row) gerade, außen ausgeblendet
  const cells: { x: number; r: number; ci: number }[] = []
  for (let r = 0; r < rows; r++) for (let x = -4; x <= 4; x++) if ((x + r) % 2 === 0) cells.push({ x, r, ci: chapterOfRow(r) })
  const deco = stops.filter((st) => st.col !== 0).filter((_, i) => i % 2 === 0).map((st, i) => ({ x: (i % 3 === 2 ? 3 : -3) * st.col, r: st.row, piece: DECO[i % DECO.length] }))

  return (
    <div className="iso-map" style={{ height }}>
      <svg className="iso-ground" viewBox={`${-4.5 * W / 2} 0 ${9 * W / 2} ${height}`} preserveAspectRatio="xMidYMin slice" aria-hidden>
        {cells.map((c) => {
          const cx = (c.x * W) / 2
          const cy = c.r * STEP + H / 2
          const dark = c.r % 2 === 0
          return (
            <polygon
              key={`${c.x}:${c.r}`}
              className={`iso-cell pm-c${c.ci % 4} ${dark ? 'is-dark' : ''}`}
              style={{ opacity: 1 - Math.abs(c.x) * 0.2 }}
              points={`${cx},${cy - H / 2 + 1} ${cx + W / 2 - 1},${cy} ${cx},${cy + H / 2 - 1} ${cx - W / 2 + 1},${cy}`}
            />
          )
        })}
      </svg>

      {banners.map((b) => {
        const ch = PATH[b.ci]
        const unlocked = chapterUnlocked(b.ci, state)
        const pct = Math.round(100 * chapterProgress(ch, state, progress))
        const test = ch.nodes[ch.nodes.length - 1]
        return (
          <div key={ch.id} id={`ch-${ch.id}`} className={`iso-banner pm-c${b.ci % 4} ${unlocked ? '' : 'is-locked'}`} style={{ top: b.row * STEP - 6 }}>
            <img src={`${import.meta.env.BASE_URL}pieces/celtic/${CHAPTER_ART[b.ci % 4]}.svg`} alt="" />
            <span>
              <small>Kapitel {b.ci + 1} · {ch.elo}</small>
              <b>{ch.title}</b>
            </span>
            {unlocked ? <em>{pct}%</em> : <button className="iso-banner__skip" onClick={() => onStart(test)}>Test direkt</button>}
          </div>
        )
      })}

      {deco.map((d, i) => (
        <img key={i} className="iso-deco" src={`${import.meta.env.BASE_URL}pieces/celtic/${d.piece}.svg`} alt="" style={{ left: `calc(50% + ${(d.x * W) / 2}px * var(--deco-k, 1))`, top: d.r * STEP + H / 2, zIndex: d.r * 2 + 1 }} />
      ))}

      {stops.map((st) => {
        const current = st.n.id === currentId
        const isSel = st.n.id === selectedId
        const big = st.n.kind === 'test'
        const glyph = st.done && !big ? CHECK : st.locked ? LOCK : KIND_GLYPH[st.n.kind]
        return (
          <button
            key={st.n.id}
            className={`iso-tile pm-c${st.ci % 4} ${st.done ? 'is-done' : ''} ${current ? 'is-current' : ''} ${st.locked ? 'is-locked' : ''} ${isSel ? 'is-selected' : ''} ${big ? 'is-test' : ''}`}
            style={{ left: `calc(50% + ${(st.col * W) / 2}px)`, top: st.row * STEP, zIndex: st.row * 2 + 2 }}
            onClick={() => (isSel && !st.locked ? onStart(st.n) : onSelect(st.n.id))}
            aria-label={`${nodeTitle(st.n)}${st.done ? ', erledigt' : ''}${st.locked ? ', gesperrt' : ''}`}
            title={nodeTitle(st.n)}
          >
            <svg viewBox={`0 0 ${W} ${H + D}`} width={W} height={H + D} aria-hidden>
              <polygon className="iso-tile__l" points={`0,${H / 2} ${W / 2},${H} ${W / 2},${H + D} 0,${H / 2 + D}`} />
              <polygon className="iso-tile__r" points={`${W / 2},${H} ${W},${H / 2} ${W},${H / 2 + D} ${W / 2},${H + D}`} />
              <polygon className="iso-tile__t" points={`${W / 2},0 ${W},${H / 2} ${W / 2},${H} 0,${H / 2}`} />
              <g transform={`translate(${W / 2} ${H / 2}) scale(1 0.58) rotate(45) translate(${big ? -30 : -26.4} ${big ? -30 : -26.4}) scale(${big ? 2.5 : 2.2})`}>
                <path className="iso-tile__glyph" d={glyph} />
              </g>
            </svg>
            {current && <span className="iso-next">Weiter</span>}
          </button>
        )
      })}
    </div>
  )
}

const CHAPTER_ART = ['wP', 'wN', 'wR', 'wQ']

function nodeInfo(n: PathNode): { text: string; minutes: number } {
  if (n.kind === 'lesson') {
    const l = LESSONS.find((x) => x.id === n.lesson)
    return { text: l?.summary ?? '', minutes: Math.max(3, Math.round((l?.steps.length ?? 4) * 0.8)) }
  }
  if (n.kind === 'puzzles') return { text: `${n.count} Aufgaben zum Motiv ${THEME_NAMES[n.theme] ?? n.title}. Bestanden ab ${n.pass} richtigen.`, minutes: n.count }
  if (n.kind === 'drill') return { text: DRILLS.find((d) => d.id === n.drill)?.text ?? 'Brettblick-Übung.', minutes: 3 }
  return { text: `Kapiteltest: ${n.count} gemischte Aufgaben${n.review.length ? ', auch aus früheren Kapiteln' : ''}. Bestanden ab ${n.pass} richtigen.`, minutes: Math.round(n.count * 1.5) }
}

function LockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M7 10V7a5 5 0 0 1 10 0v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h1Zm2 0h6V7a3 3 0 0 0-6 0v3Z" />
    </svg>
  )
}

function NodeRunner({ node, onClose, backLabel }: { node: PathNode; onClose: () => void; backLabel: string }) {
  if (node.kind === 'lesson') {
    const lesson = LESSONS.find((l) => l.id === node.lesson)
    if (!lesson) return null
    return (
      <LessonPlayer
        lesson={lesson}
        backLabel={backLabel}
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
    return <Vision initial={node.drill} onAbort={onClose} onFinished={async () => { await recordNode(node.id, { passed: true }); onClose() }} />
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
