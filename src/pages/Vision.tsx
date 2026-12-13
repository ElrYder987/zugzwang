// Brettblick: kurze Übungen für Orientierung, Vorstellung und Gefahrenerkennung.
import { Chess, SQUARES, type Square } from 'chess.js'
import { DrillArt } from '../components/DrillArt'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Board } from '../components/Board'
import { playUci } from '../lib/analyze'
import { getSetting, setSetting } from '../lib/db'
import { hangingPieces, hangingReason } from '../lib/hanging'
import { getEngine } from '../lib/pipeline'
import { addXp, signalRight, signalWrong } from '../lib/progress'
import { playSound } from '../lib/sound'
import { loadTheme, type Puzzle } from '../lib/puzzles'
import { LINES } from '../lib/openings'
import { forcingMoves, trackPieces, isLight, knightDistance, knightMoves, queenAttacks, randomSquare } from '../lib/vision'
import { winPercent } from '../lib/winprob'
import { sanShow } from '../lib/explain'

type Drill = 'threat' | 'cct' | 'blind' | 'calc' | 'coords' | 'colors' | 'knight' | 'hanging' | 'memory' | 'eval'


export const DRILLS: { id: Drill; title: string; text: string }[] = [
  { id: 'threat', title: 'Was droht?', text: 'Du hast gerade gezogen. Finde die stärkste Antwort deines Gegners, bevor er sie spielt.' },
  { id: 'blind', title: 'Blindpartie', text: 'Nur Züge als Text, das Brett bleibt in der Grundstellung. Wo steht die Figur jetzt?' },
  { id: 'calc', title: 'Vorausrechnen', text: 'Mate in 2: Das Brett bewegt sich nicht mit. Spiel die ganze Lösung im Kopf.' },
  { id: 'cct', title: 'Check & Schlag', text: 'Finde alle Checks und Schlagzüge. Die Gewohnheit, die Blunder verhindert.' },
  { id: 'coords', title: 'Koordinaten', text: 'Klicke so schnell wie möglich das genannte Feld. 30 Sekunden.' },
  { id: 'colors', title: 'Feldfarbe', text: 'Hell oder dunkel? Ohne Brett, nur im Kopf. 30 Sekunden.' },
  { id: 'knight', title: 'Knight-Wege', text: 'Bring den Knight auf kürzestem Weg ans Ziel. Ab Runde 4 lauert eine Queen.' },
  { id: 'hanging', title: 'Gefahren-Scan', text: 'Finde alle Hanging Pieces beider Farben in echten Partiestellungen.' },
  { id: 'memory', title: 'Stellungsgedächtnis', text: 'Präg dir die Stellung ein. Dann verschwinden die Figuren.' },
  { id: 'eval', title: 'Bewertung schätzen', text: 'Wer steht besser? Trainiert dein Stellungsgefühl.' },
]

async function saveBest(drill: Drill, score: number): Promise<number> {
  const raw = await getSetting('visionBest')
  const best: Record<string, number> = raw ? JSON.parse(raw) : {}
  if (score > (best[drill] ?? 0)) best[drill] = score
  await setSetting('visionBest', JSON.stringify(best))
  await addXp(10 + Math.min(20, score))
  return best[drill]
}

export function Vision({ initial, onFinished, onAbort }: { initial?: Drill; onFinished?: () => void; onAbort?: () => void }) {
  const [drill, setDrill] = useState<Drill | null>(initial ?? null)
  const [best, setBest] = useState<Record<string, number>>({})
  useEffect(() => {
    getSetting('visionBest').then((r) => setBest(r ? JSON.parse(r) : {}))
  }, [drill])
  const completed = useRef(false)
  const done = async (score: number) => {
    completed.current = true
    if (drill) await saveBest(drill, score)
  }
  if (drill) {
    // Nur nach einer beendeten Runde zählt die Übung als erledigt
    const back = () => (onFinished ? (completed.current || !onAbort ? onFinished() : onAbort()) : setDrill(null))
    const props = { onDone: done, onBack: back }
    return (
      <div className="train-shell">
        <div className="panel shell-head"><button className="link" onClick={back}>← {onAbort ? 'Zurück' : 'Brettblick'}</button><h2 style={{ marginTop: 8 }}>{DRILLS.find((d) => d.id === drill)?.title}</h2></div>
        {drill === 'threat' && <ThreatDrill {...props} />}
        {drill === 'cct' && <CctDrill {...props} />}
        {drill === 'blind' && <BlindDrill {...props} />}
        {drill === 'calc' && <CalcDrill {...props} />}
        {drill === 'coords' && <Coords {...props} />}
        {drill === 'colors' && <Colors {...props} />}
        {drill === 'knight' && <KnightRoutes {...props} />}
        {drill === 'hanging' && <HangingScan {...props} />}
        {drill === 'memory' && <Memory {...props} />}
        {drill === 'eval' && <EvalGuess {...props} />}
        <div className="row shell-actions" />
      </div>
    )
  }
  const groups: { title: string; text: string; ids: Drill[] }[] = [
    { title: 'Gefahren sehen', text: 'Gegen Blunder: Was droht, was hängt, welche Züge sind forcierend?', ids: ['threat', 'cct', 'hanging'] },
    { title: 'Im Kopf rechnen', text: 'Stellungen sehen, ohne dass das Brett mitzieht.', ids: ['calc', 'blind', 'memory', 'eval'] },
    { title: 'Brett kennen', text: 'Felder und Wege ohne Nachdenken finden.', ids: ['coords', 'colors', 'knight'] },
  ]
  return (
    <div>
      <section className="panel hero">
        <div>
          <h1>Brettblick</h1>
          <p className="muted">Kurze Übungen für das, was im Spiel am meisten kostet: Gefahren übersehen und falsch rechnen.</p>
        </div>
      </section>
      {groups.map((g) => (
        <section key={g.title} className="vis-group">
          <h2>{g.title}</h2>
          <p className="muted">{g.text}</p>
          <div className="vis-tiles">
            {g.ids.map((id) => {
              const d = DRILLS.find((x) => x.id === id)!
              return (
                <button key={id} className="vis-tile" onClick={() => setDrill(id)}>
                  <DrillArt id={id} />
                  <span className="vis-text">
                    <strong>{d.title}</strong>
                    <span className="muted">{d.text}</span>
                    {best[id] ? <small className="vis-best">Rekord {best[id]}</small> : null}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

type DrillProps = { onDone: (score: number) => Promise<void>; onBack: () => void }

function useTimer(seconds: number, running: boolean, onEnd: () => void) {
  const [left, setLeft] = useState(seconds)
  const end = useRef(onEnd)
  end.current = onEnd
  useEffect(() => {
    if (!running) return
    setLeft(seconds)
    const t0 = Date.now()
    const id = window.setInterval(() => {
      const l = Math.max(0, seconds - Math.floor((Date.now() - t0) / 1000))
      setLeft(l)
      if (l === 0) {
        window.clearInterval(id)
        end.current()
      }
    }, 200)
    return () => window.clearInterval(id)
  }, [running, seconds])
  return left
}

function Result({ score, label, onAgain, onBack }: { score: number; label: string; onAgain: () => void; onBack: () => void }) {
  return (
    <div className="panel center">
      <div className="big">{score}</div>
      <p className="muted">{label}</p>
      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="primary" onClick={onAgain}><span className="emo">🔁</span>Nochmal</button>
        <button className="secondary" onClick={onBack}><span className="emo">✅</span>Fertig</button>
      </div>
    </div>
  )
}

const EMPTY_FEN = '8/8/8/8/8/8/8/8 w - - 0 1'

function Coords({ onDone, onBack }: DrillProps) {
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const [target, setTarget] = useState(randomSquare())
  const [score, setScore] = useState(0)
  const [flash, setFlash] = useState<Record<string, string>>({})
  const [orientation, setOrientation] = useState<'white' | 'black'>('white')
  const scoreRef = useRef(0)
  const left = useTimer(30, running, () => {
    setRunning(false)
    setFinished(true)
    onDone(scoreRef.current)
  })
  const click = (sq: string) => {
    if (!running) return
    if (sq === target) {
      scoreRef.current++
      setScore(scoreRef.current)
      setFlash({ [sq]: 'hl-good' })
      setTarget(randomSquare())
      playSound('move')
    } else { setFlash({ [sq]: 'hl-bad' }); signalWrong() }
  }
  if (finished) return <Result score={score} label="Felder in 30 Sekunden" onAgain={() => { setFinished(false); setScore(0); scoreRef.current = 0 }} onBack={onBack} />
  return (
    <div className="train">
      <div className="train-board"><Board fen={EMPTY_FEN} orientation={orientation} onSquare={click} highlights={flash} coordinates={false} /></div>
      <aside className="panel train-side">
        {running ? (
          <>
            <div className="target-square">{target}</div>
            <p className="muted">{left} s · {score} richtig</p>
          </>
        ) : (
          <>
            <p>Das Brett hat keine Beschriftung. Klicke das angezeigte Feld.</p>
            <div className="row">
              <button className="primary" onClick={() => setRunning(true)}>Start</button>
              <button className="secondary" onClick={() => setOrientation(orientation === 'white' ? 'black' : 'white')}>Aus Sicht von {orientation === 'white' ? 'Schwarz' : 'Weiß'}</button>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}

function Colors({ onDone, onBack }: DrillProps) {
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const [sq, setSq] = useState(randomSquare())
  const [score, setScore] = useState(0)
  const [wrong, setWrong] = useState(0)
  const scoreRef = useRef(0)
  const left = useTimer(30, running, () => {
    setRunning(false)
    setFinished(true)
    onDone(scoreRef.current)
  })
  const answer = (light: boolean) => {
    if (isLight(sq) === light) {
      scoreRef.current++
      setScore(scoreRef.current)
      playSound('move')
    } else {
      setWrong((w) => w + 1)
      signalWrong()
    }
    setSq(randomSquare())
  }
  useEffect(() => {
    if (!running) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') answer(true)
      if (e.key === 'ArrowRight') answer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  if (finished) return <Result score={score} label={`richtig, ${wrong} falsch`} onAgain={() => { setFinished(false); setScore(0); setWrong(0); scoreRef.current = 0 }} onBack={onBack} />
  return (
    <div className="panel center">
      {running ? (
        <>
          <div className="target-square">{sq}</div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button className="color-btn light" onClick={() => answer(true)}>Hell ←</button>
            <button className="color-btn dark" onClick={() => answer(false)}>→ Dunkel</button>
          </div>
          <p className="muted">{left} s · {score} richtig · {wrong} falsch</p>
        </>
      ) : (
        <>
          <p>Tipp: a1 ist dunkel, h1 ist hell. Diagonalen haben immer dieselbe Farbe.</p>
          <button className="primary" onClick={() => setRunning(true)}>Start</button>
        </>
      )}
    </div>
  )
}

function KnightRoutes({ onDone, onBack }: DrillProps) {
  const ROUNDS = 6
  const makeRound = (round: number) => {
    for (;;) {
      const queen = round >= 3 ? randomSquare() : null
      const forbidden = queen ? queenAttacks(queen) : new Set<string>()
      const from = randomSquare()
      const to = randomSquare()
      if (from === to || from === queen || to === queen || forbidden.has(from) || forbidden.has(to)) continue
      const d = knightDistance(from, to, forbidden)
      if (d >= 2) return { queen, forbidden, from, to, optimal: d }
    }
  }
  const [round, setRound] = useState(0)
  const [state, setState] = useState(() => makeRound(0))
  const [pos, setPos] = useState(state.from)
  const [moves, setMoves] = useState(0)
  const [total, setTotal] = useState({ optimal: 0, used: 0 })
  const [message, setMessage] = useState<string | null>(null)
  const [finished, setFinished] = useState(false)

  const fen = useMemo(() => {
    const rows = Array.from({ length: 8 }, () => Array(8).fill(''))
    const put = (sq: string, p: string) => (rows[8 - Number(sq[1])]['abcdefgh'.indexOf(sq[0])] = p)
    put(pos, 'N')
    if (state.queen) put(state.queen, 'q')
    return rows.map((r) => r.map((c) => c || '1').join('').replace(/1+/g, (m) => String(m.length))).join('/') + ' w - - 0 1'
  }, [pos, state])
  const dests = useMemo(() => new Map([[pos, knightMoves(pos).filter((m) => m !== state.queen)]]), [pos, state])

  const onMove = (uci: string) => {
    const to = uci.slice(2, 4)
    if (state.forbidden.has(to)) {
      setMessage('Die Queen schlägt deinen Knight! Zurück zum Start dieser Runde.')
      setPos(state.from)
      setMoves((m) => m + 1)
      return
    }
    setMessage(null)
    const used = moves + 1
    setPos(to)
    setMoves(used)
    if (to === state.to) {
      const t = { optimal: total.optimal + state.optimal, used: total.used + used }
      setTotal(t)
      if (round + 1 >= ROUNDS) {
        setFinished(true)
        onDone(Math.round((100 * t.optimal) / t.used))
      } else {
        const next = makeRound(round + 1)
        setMessage(used === state.optimal ? `Perfekt: ${used} Züge.` : `Ziel erreicht in ${used} Zügen, möglich waren ${state.optimal}.`)
        setRound(round + 1)
        setState(next)
        setPos(next.from)
        setMoves(0)
      }
    }
  }
  if (finished) return <Result score={Math.round((100 * total.optimal) / total.used)} label="Prozent Effizienz (100 = immer kürzester Weg)" onAgain={() => { const s = makeRound(0); setRound(0); setState(s); setPos(s.from); setMoves(0); setTotal({ optimal: 0, used: 0 }); setFinished(false) }} onBack={onBack} />
  return (
    <div className="train">
      <div className="train-board">
        <Board fen={fen} orientation="white" interactive customDests={dests} customColor="white" onMove={onMove} highlights={{ [state.to]: 'hl-target' }} />
      </div>
      <aside className="panel train-side">
        <p className="muted">Runde {round + 1} von {ROUNDS}</p>
        <h2>Knight nach {state.to}</h2>
        <p>Kürzester Weg: <strong>{state.optimal} Züge</strong>. Bisher: {moves}.</p>
        {state.queen && <p className="muted">Lande nie auf einem Feld, das die Queen auf {state.queen} angreift. Die Felder sind nicht markiert, stell sie dir vor.</p>}
        {message && <div className="feedback"><p>{message}</p></div>}
      </aside>
    </div>
  )
}

/** Letzter Zug, der zu einer Übungsstellung geführt hat (für die Markierung auf dem Brett). */
const LAST_MOVE = new Map<string, [string, string]>()
const lastOf = (fen: string) => LAST_MOVE.get(fen) ?? null

function usePuzzlePositions(theme: string, n: number) {
  const [list, setList] = useState<string[] | null>(null)
  useEffect(() => {
    loadTheme(theme).then((ps: Puzzle[]) => {
      const shuffled = [...ps].sort(() => Math.random() - 0.5).slice(0, n)
      setList(shuffled.map((p) => {
        const m = playUci(p.fen, p.moves[0])
        if (!m) return p.fen
        LAST_MOVE.set(m.after, [m.from, m.to])
        return m.after
      }))
    })
  }, [theme, n])
  return list
}

const THREAT_THEMES = ['fork', 'hangingPiece', 'mateIn1', 'pin', 'skewer', 'discoveredAttack', 'backRankMate', 'trappedPiece']

function useThreatPuzzles(n: number) {
  const [list, setList] = useState<Puzzle[] | null>(null)
  useEffect(() => {
    Promise.all(THREAT_THEMES.map((t) => loadTheme(t).catch(() => [] as Puzzle[]))).then((all) => {
      const pool = all.flat().filter((p) => p.rating < 1500 && p.moves.length >= 2)
      const seen = new Set<string>()
      const pick: Puzzle[] = []
      for (const p of [...pool].sort(() => Math.random() - 0.5)) {
        if (seen.has(p.id)) continue
        seen.add(p.id)
        pick.push(p)
        if (pick.length >= n) break
      }
      setList(pick)
    })
  }, [n])
  return list
}

/** Gegnerzug-Training: Die Stellung nach deinem (schlechten) Zug. Welche Antwort tut weh? */
function ThreatDrill({ onDone, onBack }: DrillProps) {
  const N = 8
  const puzzles = useThreatPuzzles(N)
  const [i, setI] = useState(0)
  const [answer, setAnswer] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)
  if (!puzzles) return <p className="muted">Lade Stellungen …</p>
  if (!puzzles.length) return <p className="muted">Keine Stellungen gefunden.</p>
  if (finished) return <Result score={score} label={`von ${N} Drohungen erkannt`} onAgain={onBack} onBack={onBack} />
  const p = puzzles[i]
  const setup = playUci(p.fen, p.moves[0])
  if (!setup) return <p className="muted">Stellung fehlerhaft.</p>
  const fen = setup.after
  const me: 'white' | 'black' = new Chess(p.fen).turn() === 'w' ? 'white' : 'black'
  const best = p.moves[1]
  const isCorrect = (uci: string) => {
    if (uci.slice(0, 4) === best.slice(0, 4)) return true
    const c = new Chess(fen)
    try { c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }) } catch { return false }
    return c.isCheckmate()
  }
  const correct = answer ? isCorrect(answer) : false
  const bestSan = (() => { const c = new Chess(fen); try { return sanShow(c.move({ from: best.slice(0, 2), to: best.slice(2, 4), promotion: best[4] }).san) } catch { return best } })()
  const mySan = (() => { const c = new Chess(p.fen); try { return sanShow(c.move({ from: p.moves[0].slice(0, 2), to: p.moves[0].slice(2, 4), promotion: p.moves[0][4] }).san) } catch { return '' } })()
  const play = (uci: string) => {
    if (answer) return
    setAnswer(uci)
    if (isCorrect(uci)) { setScore((s) => s + 1); signalRight() }
    else signalWrong()
  }
  const next = () => {
    if (i + 1 >= N) {
      setFinished(true)
      onDone(score)
    } else {
      setI(i + 1)
      setAnswer(null)
    }
  }
  const arrows = answer
    ? [{ from: best.slice(0, 2), to: best.slice(2, 4), color: 'green' as const }, ...(correct ? [] : [{ from: answer.slice(0, 2), to: answer.slice(2, 4), color: 'red' as const }])]
    : []
  return (
    <div className="train">
      <div className="train-board">
        <Board key={`${i}-${answer ?? ''}`} fen={fen} orientation={me} interactive={!answer} onMove={play} lastMove={[p.moves[0].slice(0, 2), p.moves[0].slice(2, 4)]} arrows={arrows} />
      </div>
      <aside className="panel train-side">
        <p className="muted">Stellung {i + 1} von {N} · Treffer {score}</p>
        <h2>Du hast {mySan} gespielt. Was droht jetzt?</h2>
        <p>Zieh für deinen Gegner. Welche Antwort bestraft deinen Zug am härtesten? Denk an Check, Schlagzüge und Angriffe auf ungedeckte Figuren.</p>
        {answer && (
          <div className={`feedback ${correct ? 'good' : 'bad'}`}>
            <p>{correct ? `Genau. ${bestSan} hätte dich erwischt. Diese Frage vor jedem Zug spart dir die meisten Punkte.` : `Die Strafe wäre ${bestSan} gewesen (grüner Pfeil). Vor jedem Zug: Was kann der Gegner danach schlagen oder mit Check machen?`}</p>
            <button className="primary" onClick={next}>Weiter</button>
          </div>
        )}
      </aside>
    </div>
  )
}

function CctDrill({ onDone, onBack }: DrillProps) {
  const N = 6
  const raw = usePuzzlePositions('middlegame', 30)
  const positions = useMemo(() => raw?.filter((f) => { const n = forcingMoves(f).length; return n >= 2 && n <= 9 }).slice(0, N) ?? null, [raw])
  const [i, setI] = useState(0)
  const [found, setFound] = useState<string[]>([])
  const [wrong, setWrong] = useState<string[]>([])
  const [checked, setChecked] = useState(false)
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)
  if (!positions) return <p className="muted">Lade Stellungen …</p>
  if (finished || !positions.length) return <Result score={score} label={`von ${positions.length} Stellungen komplett gefunden`} onAgain={onBack} onBack={onBack} />
  const fen = positions[i]
  const all = forcingMoves(fen)
  const me: 'white' | 'black' = new Chess(fen).turn() === 'w' ? 'white' : 'black'
  const play = (uci: string) => {
    if (checked) return
    const u = uci.slice(0, 4)
    if (all.some((m) => m.uci === u)) {
      if (!found.includes(u)) setFound((f) => [...f, u])
    } else {
      if (!wrong.includes(u)) setWrong((w) => [...w, u])
      signalWrong()
    }
  }
  const check = () => {
    setChecked(true)
    if (found.length === all.length && !wrong.length) { setScore((s) => s + 1); signalRight() }
    else signalWrong()
  }
  const next = () => {
    if (i + 1 >= positions.length) {
      setFinished(true)
      onDone(score)
    } else {
      setI(i + 1)
      setFound([])
      setWrong([])
      setChecked(false)
    }
  }
  const arrows = [
    ...found.map((u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), color: 'green' as const })),
    ...(checked ? all.filter((m) => !found.includes(m.uci)).map((m) => ({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), color: 'yellow' as const })) : []),
  ]
  const missed = all.filter((m) => !found.includes(m.uci))
  const sanOf = (u: string) => sanShow(all.find((m) => m.uci === u)?.san ?? u)
  return (
    <div className="train">
      <div className="train-board">
        <Board key={`${i}-${found.length}-${wrong.length}-${checked}`} fen={fen} orientation={me} interactive={!checked} onMove={play} arrows={arrows} lastMove={lastOf(fen)} />
      </div>
      <aside className="panel train-side">
        <p className="muted">Stellung {i + 1} von {positions.length} · {me === 'white' ? 'Weiß' : 'Schwarz'} am Zug</p>
        <h2>Finde alle Checks und Schlagzüge</h2>
        <p>Zieh jeden einzeln auf dem Brett. Gefundene bleiben als grüner Pfeil stehen. Gute Spieler machen diesen Scan vor jedem Zug, für sich und für den Gegner.</p>
        <p className="muted">Gefunden: {found.length ? found.map(sanOf).join(', ') : 'noch keiner'}{wrong.length ? ` · Daneben: ${wrong.length}` : ''}</p>
        {!checked ? (
          <button className="primary" onClick={check}><span className="emo">✅</span>Ich hab alle</button>
        ) : (
          <div className={`feedback ${!missed.length && !wrong.length ? 'good' : 'bad'}`}>
            <p>{!missed.length ? (wrong.length ? 'Alle gefunden, aber auch ein paar ruhige Züge probiert.' : `Perfekt, alle ${all.length} gefunden.`) : `Übersehen (gelb): ${missed.map((m) => sanShow(m.san)).join(', ')}.`}</p>
            <button className="primary" onClick={next}>Weiter</button>
          </div>
        )}
      </aside>
    </div>
  )
}

function HangingScan({ onDone, onBack }: DrillProps) {
  const N = 8
  const positions = usePuzzlePositions('middlegame', N)
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<string[]>([])
  const [checked, setChecked] = useState(false)
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)
  if (!positions) return <p className="muted">Lade Stellungen …</p>
  const fen = positions[i]
  const answer: string[] = [...hangingPieces(fen, 'w'), ...hangingPieces(fen, 'b')]
  const correct = picked.length === answer.length && answer.every((s) => picked.includes(s))
  const highlights: Record<string, string> = {}
  for (const s of picked) highlights[s] = checked ? (answer.includes(s) ? 'hl-good' : 'hl-bad') : 'hl-pick'
  if (checked) for (const s of answer) if (!picked.includes(s)) highlights[s] = 'hl-miss'
  const next = () => {
    if (i + 1 >= N) {
      setFinished(true)
      onDone(score)
    } else {
      setI(i + 1)
      setPicked([])
      setChecked(false)
    }
  }
  if (finished) return <Result score={score} label={`von ${N} Stellungen fehlerfrei`} onAgain={onBack} onBack={onBack} />
  const turn = new Chess(fen).turn() === 'w' ? 'Weiß' : 'Schwarz'
  return (
    <div className="train">
      <div className="train-board">
        <Board fen={fen} orientation="white" lastMove={lastOf(fen)} highlights={highlights} onSquare={(sq) => !checked && setPicked((p) => (p.includes(sq) ? p.filter((x) => x !== sq) : [...p, sq]))} />
      </div>
      <aside className="panel train-side">
        <p className="muted">Stellung {i + 1} von {N} · {turn} am Zug</p>
        <h2>Welche Figuren hängen?</h2>
        <p>Beide Farben. Hängt heißt: Die Figur wird angegriffen und ist nicht gedeckt, oder ein billigerer Angreifer kann sie schlagen. Ungedeckt allein reicht nicht. Pawns und Kings zählen nicht.</p>
        {!checked ? (
          <button className="primary" onClick={() => { setChecked(true); if (correct) { setScore((s) => s + 1); signalRight() } else signalWrong() }}>{picked.length ? 'Prüfen' : 'Nichts hängt'}</button>
        ) : (
          <div className={`feedback ${correct ? 'good' : 'bad'}`}>
            <p>{correct ? (answer.length ? 'Alles gefunden!' : 'Richtig, hier hängt nichts.') : `Hängend waren: ${answer.length ? answer.join(', ') : 'keine'}. Gelb: übersehen. Rot: hängt nicht.`}</p>
            {!correct && (
              <ul className="tips">
                {[...picked.filter((s) => !answer.includes(s)), ...answer.filter((s) => !picked.includes(s))].map((s) => {
                  const pc = new Chess(fen).get(s as Square)
                  const text = pc ? hangingReason(fen, s as Square, pc.color) : `Auf ${s} steht keine Figur.`
                  return <li key={s}>{text}</li>
                })}
              </ul>
            )}
            <button className="primary" onClick={next}>Weiter</button>
          </div>
        )}
      </aside>
    </div>
  )
}

const PIECE_NAMES: Record<string, string> = { k: 'King', q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight', p: 'Pawn' }

function Memory({ onDone, onBack }: DrillProps) {
  const N = 6
  const positions = usePuzzlePositions('opening', N)
  const [i, setI] = useState(0)
  const [phase, setPhase] = useState<'look' | 'ask' | 'answered'>('look')
  const [last, setLast] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)
  const question = useMemo(() => {
    if (!positions) return null
    const c = new Chess(positions[i])
    const counts = new Map<string, string[]>()
    for (const sq of SQUARES) {
      const p = c.get(sq)
      if (!p || p.type === 'p') continue
      const key = `${p.color}${p.type}`
      counts.set(key, [...(counts.get(key) ?? []), sq])
    }
    const unique = [...counts.entries()].filter(([, s]) => s.length === 1 && s[0])
    const [key, [sq]] = unique[Math.floor(Math.random() * unique.length)]
    return { square: sq, label: pieceLabel(key) }
  }, [positions, i])
  useEffect(() => {
    if (phase !== 'look') return
    const t = window.setTimeout(() => setPhase('ask'), 6000)
    return () => window.clearTimeout(t)
  }, [phase, i])
  if (!positions || !question) return <p className="muted">Lade Stellungen …</p>
  const answer = (sq: string) => {
    if (phase !== 'ask') return
    setLast(sq)
    setPhase('answered')
    if (sq === question.square) { setScore((s) => s + 1); signalRight() } else signalWrong()
  }
  const next = () => {
    if (i + 1 >= N) {
      setFinished(true)
      onDone(score)
    } else {
      setI(i + 1)
      setPhase('look')
      setLast(null)
    }
  }
  if (finished) return <Result score={score} label={`von ${N} richtig erinnert`} onAgain={onBack} onBack={onBack} />
  const hl: Record<string, string> = {}
  if (phase === 'answered') {
    hl[question.square] = 'hl-good'
    if (last && last !== question.square) hl[last] = 'hl-bad'
  }
  return (
    <div className="train">
      <div className="train-board"><Board fen={positions[i]} orientation="white" hidePieces={phase === 'ask'} onSquare={answer} highlights={hl} /></div>
      <aside className="panel train-side">
        <p className="muted">Stellung {i + 1} von {N}</p>
        {phase === 'look' && <><h2>Präg dir die Stellung ein</h2><p>6 Sekunden. Wo stehen die Figuren?</p></>}
        {phase !== 'look' && <h2>Wo stand {isFem(question.label) ? 'die' : 'der'} {question.label}?</h2>}
        {phase === 'answered' && (
          <div className={`feedback ${last === question.square ? 'good' : 'bad'}`}>
            <p>{last === question.square ? 'Richtig!' : `${isFem(question.label) ? 'Sie' : 'Er'} stand auf ${question.square}.`}</p>
            <button className="primary" onClick={next}>Weiter</button>
          </div>
        )}
      </aside>
    </div>
  )
}

function EvalGuess({ onDone, onBack }: DrillProps) {
  const N = 8
  const positions = usePuzzlePositions('middlegame', N)
  const [i, setI] = useState(0)
  const [truth, setTruth] = useState<{ win: number; cat: number; best: string | null } | null>(null)
  const [guess, setGuess] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)
  useEffect(() => {
    if (!positions) return
    setTruth(null)
    const fen = positions[i]
    let live = true
    getEngine().evaluate(fen, 12).then((ev) => {
      if (!live) return // Antwort zu einer früheren Stellung
      const white = fen.split(' ')[1] === 'w' ? winPercent(ev.score) : 100 - winPercent(ev.score)
      const best = ev.bestMove ? playUci(fen, ev.bestMove)?.san ?? null : null
      setTruth({ win: white, cat: white >= 65 ? 0 : white <= 35 ? 2 : 1, best })
    }).catch(() => undefined)
    return () => { live = false }
  }, [positions, i])
  if (!positions) return <p className="muted">Lade Stellungen …</p>
  const OPTIONS = ['Weiß steht besser', 'Ungefähr ausgeglichen', 'Schwarz steht besser']
  const next = () => {
    if (i + 1 >= N) {
      setFinished(true)
      onDone(score)
    } else {
      setI(i + 1)
      setGuess(null)
    }
  }
  if (finished) return <Result score={score} label={`von ${N} richtig eingeschätzt`} onAgain={onBack} onBack={onBack} />
  return (
    <div className="train">
      <div className="train-board"><Board fen={positions[i]} orientation="white" lastMove={lastOf(positions[i])} /></div>
      <aside className="panel train-side">
        <p className="muted">Stellung {i + 1} von {N} · {positions[i].split(' ')[1] === 'w' ? 'Weiß' : 'Schwarz'} am Zug</p>
        <h2>Wer steht besser?</h2>
        <p className="muted">Zähle Material, prüfe Drohungen und King-Sicherheit.</p>
        <div className="choices">
          {OPTIONS.map((o, k) => (
            <button key={k} disabled={guess !== null || !truth} className={`choice ${guess !== null && truth ? (k === truth.cat ? 'right' : k === guess ? 'wrong' : '') : ''}`} onClick={() => { setGuess(k); if (truth && k === truth.cat) { setScore((s) => s + 1); signalRight() } else signalWrong() }}>{o}</button>
          ))}
        </div>
        {!truth && <p className="muted">Stockfish bewertet …</p>}
        {guess !== null && truth && (
          <div className={`feedback ${guess === truth.cat ? 'good' : 'bad'}`}>
            <p>Gewinnchance Weiß laut Stockfish: {truth.win.toFixed(0)} %.{truth.best && <> Bester Zug: <strong>{sanShow(truth.best)}</strong>.</>}</p>
            <button className="primary" onClick={next}>Weiter</button>
          </div>
        )}
      </aside>
    </div>
  )
}

/** „die“/„sie“ für die Queen, sonst „der“/„er“. */
function isFem(label: string): boolean {
  return label.includes('Queen')
}

function pieceLabel(key: string): string {
  return `${key[0] === 'w' ? 'weiße' : 'schwarze'} ${PIECE_NAMES[key[1]]}`
}


const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/** Blindpartie: Züge nur als Text, dann eine Figur auf dem Brett finden. */
function BlindDrill({ onDone, onBack }: DrillProps) {
  const N = 6
  const rounds = useMemo(() => {
    const out: { moves: string[]; start: string; end: string; label: string }[] = []
    const pool = [...LINES].sort(() => Math.random() - 0.5)
    for (let r = 0; r < N; r++) {
      const line = pool[r % pool.length]
      const plies = Math.min(line.san.length, 4 + r * 2)
      const moves = line.san.slice(0, plies)
      // Am meisten zu verfolgen gibt es bei Figuren, die mehrfach gezogen haben. Ab Runde 3 nur noch solche, wenn möglich.
      const moved = trackPieces(moves).filter((p) => p.type !== 'p' || r < 2)
      const busy = moved.filter((p) => p.moves >= 2)
      const pool2 = r >= 2 && busy.length ? busy : moved
      const pick = pool2[Math.floor(Math.random() * pool2.length)] ?? trackPieces(moves)[0]
      out.push({ moves, start: pick.start, end: pick.end, label: `${pick.color === 'w' ? 'weiße' : 'schwarze'} ${PIECE_NAMES[pick.type]} von ${pick.start}` })
    }
    return out
  }, [])
  const [i, setI] = useState(0)
  const [answer, setAnswer] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)
  if (finished) return <Result score={score} label={`von ${N} Figuren gefunden`} onAgain={onBack} onBack={onBack} />
  const round = rounds[i]
  const pick = (sq: string) => {
    if (answer) return
    setAnswer(sq)
    if (sq === round.end) { setScore((s) => s + 1); signalRight() }
    else signalWrong()
  }
  const next = () => {
    if (i + 1 >= N) { setFinished(true); onDone(score) } else { setI(i + 1); setAnswer(null) }
  }
  const highlights: Record<string, string> = { [round.start]: 'hl-pick' }
  if (answer) { highlights[round.end] = 'hl-good'; if (answer !== round.end) highlights[answer] = 'hl-bad' }
  const text = round.moves.map((m, k) => (k % 2 === 0 ? `${k / 2 + 1}. ${sanShow(m)}` : sanShow(m))).join(' ')
  return (
    <div className="train">
      <div className="train-board">
        <Board fen={START_FEN} orientation="white" highlights={highlights} onSquare={pick} arrows={answer ? [{ from: round.start, to: round.end, color: 'green' }] : []} />
      </div>
      <aside className="panel train-side">
        <p className="muted">Runde {i + 1} von {N} · {round.moves.length} Halbzüge</p>
        <h2>Spiel im Kopf mit:</h2>
        <p className="blind-moves">{text}</p>
        <p>Wo steht jetzt {isFem(round.label) ? 'die' : 'der'} <strong>{round.label}</strong>? Klicke das Feld an.</p>
        {answer && (
          <div className={`feedback ${answer === round.end ? 'good' : 'bad'}`}>
            <p>{answer === round.end ? 'Richtig gesehen!' : `${isFem(round.label) ? 'Sie' : 'Er'} steht auf ${round.end}.`}</p>
            <button className="primary" onClick={next}>Weiter</button>
          </div>
        )}
      </aside>
    </div>
  )
}

/** Vorausrechnen: Matt in 2, das Brett bleibt in der Ausgangsstellung stehen. Züge per Klick auf zwei Felder. */
function CalcDrill({ onDone, onBack }: DrillProps) {
  const N = 6
  const [puzzles, setPuzzles] = useState<Puzzle[] | null>(null)
  useEffect(() => {
    loadTheme('mateIn2').then((ps) => setPuzzles([...ps].filter((p) => p.moves.length === 4).sort(() => Math.random() - 0.5).slice(0, N)))
  }, [])
  const [i, setI] = useState(0)
  const [ply, setPly] = useState(1)
  const [from, setFrom] = useState<string | null>(null)
  const [played, setPlayed] = useState<string[]>([])
  const [state, setState] = useState<'run' | 'good' | 'bad'>('run')
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)
  if (!puzzles) return <p className="muted">Lade Aufgaben …</p>
  if (finished || !puzzles.length) return <Result score={score} label={`von ${puzzles.length} Mates im Kopf gefunden`} onAgain={onBack} onBack={onBack} />
  const p = puzzles[i]
  const shown = playUci(p.fen, p.moves[0])!.after
  const me: 'white' | 'black' = new Chess(shown).turn() === 'w' ? 'white' : 'black'
  // Aktuelle (unsichtbare) Stellung nach den bisherigen Zügen
  let hidden = shown
  for (let k = 1; k < ply; k++) hidden = playUci(hidden, p.moves[k])!.after
  const sanList: string[] = []
  { let f = shown; for (let k = 1; k < ply; k++) { const m = playUci(f, p.moves[k])!; sanList.push(sanShow(m.san)); f = m.after } }

  const click = (sq: string) => {
    if (state !== 'run') return
    if (!from) { setFrom(sq); return }
    const uci = from + sq
    setFrom(null)
    const c = new Chess(hidden)
    let mv
    try { mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: 'q' }) } catch { setFrom(sq); return }
    const ok = uci === p.moves[ply].slice(0, 4) || c.isCheckmate()
    setPlayed((x) => [...x, mv.san])
    if (!ok) { setState('bad'); signalWrong(); return }
    if (c.isCheckmate() || ply + 1 >= p.moves.length) { setState('good'); setScore((s) => s + 1); signalRight(); return }
    setPly(ply + 2)
  }
  const next = () => {
    if (i + 1 >= puzzles.length) { setFinished(true); onDone(score) } else { setI(i + 1); setPly(1); setPlayed([]); setFrom(null); setState('run') }
  }
  const solution = (() => { let f = shown; return p.moves.slice(1).map((u) => { const m = playUci(f, u)!; f = m.after; return sanShow(m.san) }).join(' ') })()
  return (
    <div className="train">
      <div className="train-board">
        <Board fen={state === 'run' ? shown : hidden} orientation={me} highlights={from ? { [from]: 'hl-pick' } : {}} onSquare={click} lastMove={[p.moves[0].slice(0, 2), p.moves[0].slice(2, 4)]} />
      </div>
      <aside className="panel train-side">
        <p className="muted">Aufgabe {i + 1} von {puzzles.length} · {me === 'white' ? 'Weiß' : 'Schwarz'} am Zug · Mate in 2</p>
        <h2>{ply === 1 ? 'Dein erster Zug?' : 'Und jetzt, im Kopf?'}</h2>
        <p>Klicke erst das Startfeld, dann das Zielfeld. Das Brett zieht <strong>nicht</strong> mit: Den zweiten Zug spielst du aus der Stellung in deinem Kopf.</p>
        {sanList.length > 0 && <p className="blind-moves">Bisher: {sanList.join(' ')}</p>}
        {state === 'good' && <div className="feedback good"><p>Checkmate im Kopf gefunden! {played.map(sanShow).join(' ')}</p><button className="primary" onClick={next}>Weiter</button></div>}
        {state === 'bad' && <div className="feedback bad"><p>{sanShow(played[played.length - 1] ?? '')} war es nicht. Lösung: {solution}</p><button className="primary" onClick={next}>Weiter</button></div>}
      </aside>
    </div>
  )
}
