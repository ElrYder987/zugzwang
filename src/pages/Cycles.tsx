// Taktik-Zyklen (Woodpecker): festes Set, mehrere Durchgänge, jeder genauer und schneller.
import { useEffect, useRef, useState } from 'react'
import { LineTrainer, type LineResult } from '../components/LineTrainer'
import { advice, buildSet, fmtTime, getCycleSet, nextPuzzle, record, saveCycleSet, SET_SIZES, startCycle, summarize, type CycleSet } from '../lib/cycles'
import { loadMixed } from '../lib/daily'
import { explainMove } from '../lib/explainEngine'
import { addXp, signalWrong, today } from '../lib/progress'
import { getPuzzleStats, recordPuzzle, THEME_NAMES } from '../lib/puzzles'

export function Cycles() {
  const [set, setSet] = useState<CycleSet | null | undefined>(undefined)
  const [playing, setPlaying] = useState(false)
  const [building, setBuilding] = useState(false)
  const [size, setSize] = useState(50)

  useEffect(() => {
    getCycleSet().then(setSet)
  }, [])

  const update = async (s: CycleSet | null) => {
    setSet(s)
    await saveCycleSet(s)
  }

  const create = async (size: number) => {
    setBuilding(true)
    try {
      const [pool, stats] = await Promise.all([loadMixed(), getPuzzleStats()])
      const rating = Math.round(stats.rating)
      const puzzles = buildSet(pool, rating, size, `${Date.now()}`)
      await update(startCycle({ id: `set-${Date.now()}`, created: today(), rating, puzzles, cycles: [] }, today()))
    } finally {
      setBuilding(false)
    }
  }

  if (set === undefined) return <p className="muted">Lade …</p>

  if (set && playing) return <CyclePlay set={set} onChange={update} onStop={() => setPlaying(false)} />

  if (!set || !set.puzzles.length) {
    return (
      <div className="page cycles-page">
        <h1>Taktik-Set</h1>
        <p className="muted cycles-lead">
          Ein festes Set von Aufgaben, etwas leichter als dein Niveau, das du mehrmals durchspielst.
          Beim ersten Mal rechnest du, beim dritten Mal siehst du die Lösung sofort. Genau dieses schnelle Sehen brauchst du in 10-Minuten-Partien.
        </p>
        <div className="cy-steps" aria-hidden>
          <div><b>1.</b><span>Durchgang</span><small>rechnen</small><i style={{ width: '100%' }} /></div>
          <div><b>2.</b><span>Durchgang</span><small>wiedererkennen</small><i style={{ width: '60%' }} /></div>
          <div><b>3.</b><span>Durchgang</span><small>sofort sehen</small><i style={{ width: '30%' }} /></div>
        </div>
        <h2 className="cycles-q">Wie groß soll dein Set sein?</h2>
        <div className="cy-sizes" role="radiogroup" aria-label="Größe">
          {SET_SIZES.map((n) => (
            <button key={n} role="radio" aria-checked={size === n} className={`cy-size ${size === n ? 'on' : ''}`} onClick={() => setSize(n)}>
              <strong>{n} Aufgaben</strong>
              <span className="muted">{n === 30 ? 'Ein Durchgang etwa 20 Minuten' : n === 50 ? 'Empfohlen, etwa 35 Minuten pro Durchgang' : 'Ein Durchgang über mehrere Tage'}</span>
            </button>
          ))}
        </div>
        <button className="primary big-btn cy-go" disabled={building} onClick={() => create(size)}>{building ? 'Stelle dein Set zusammen …' : 'Set erstellen'}</button>
      </div>
    )
  }

  const sums = set.cycles.map((_, i) => summarize(set, i))
  const cur = sums[sums.length - 1]
  const running = cur && !cur.finished
  return (
    <div className="page cycles-page">
      <span className="eyebrow">Taktik-Set vom {new Date(set.created).toLocaleDateString('de-DE')} · {set.puzzles.length} Aufgaben um {set.rating}</span>
      <h1>{running ? `Durchgang ${cur.index + 1}: ${cur.done} von ${cur.total}` : `${sums.length} ${sums.length === 1 ? 'Durchgang' : 'Durchgänge'} geschafft`}</h1>
      <p className="cycles-advice">{advice(set)}</p>
      <div className="row" style={{ gap: 10, margin: '14px 0 22px' }}>
        {running ? (
          <button className="primary big-btn" onClick={() => setPlaying(true)}>{cur.done ? 'Weitermachen' : 'Durchgang starten'}</button>
        ) : (
          <button className="primary big-btn" onClick={async () => { await update(startCycle(set, today())); setPlaying(true) }}>Durchgang {sums.length + 1} starten</button>
        )}
        <button className="link" onClick={() => { if (window.confirm('Neues Set anlegen? Der Verlauf dieses Sets wird gelöscht.')) void update(null) }}>Neues Set</button>
      </div>
      <table className="cycles-table">
        <thead>
          <tr><th>Durchgang</th><th>Erledigt</th><th>Richtig</th><th>Ø pro Aufgabe</th><th>Gesamtzeit</th></tr>
        </thead>
        <tbody>
          {sums.map((s, i) => {
            const prev = sums[i - 1]
            const faster = prev?.finished && s.done ? prev.avgMs - s.avgMs : 0
            return (
              <tr key={i} className={s.finished ? '' : 'running'}>
                <td>{i + 1}</td>
                <td>{s.done}/{s.total}</td>
                <td>{s.done ? `${Math.round(s.accuracy * 100)} %` : '–'}</td>
                <td>{s.done ? fmtTime(s.avgMs) : '–'}{faster > 1000 && <span className="cycles-delta"> −{fmtTime(faster)}</span>}</td>
                <td>{s.done ? fmtTime(s.totalMs) : '–'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function CyclePlay({ set, onChange, onStop }: { set: CycleSet; onChange: (s: CycleSet) => Promise<void>; onStop: () => void }) {
  const p = nextPuzzle(set)
  // Ergebnis gehört zu genau einer Aufgabe, damit die nächste nicht mit aufgedeckter Lösung startet.
  const [res, setRes] = useState<{ id: string; r: 'ok' | 'fail' } | null>(null)
  const result = res && res.id === p?.id ? res.r : null
  const startedAt = useRef(Date.now())
  const failMs = useRef(0)
  const [why, setWhy] = useState<{ id: string; text: string } | null>(null)
  const cycleNo = set.cycles.length
  const c = summarize(set, cycleNo - 1)

  useEffect(() => {
    startedAt.current = Date.now()
  }, [p?.id])

  if (!p) {
    return (
      <div className="panel center">
        <span className="eyebrow">Durchgang {cycleNo} fertig</span>
        <div className="big">{Math.round(c.accuracy * 100)} %</div>
        <p>{c.correct} von {c.total} richtig, {fmtTime(c.avgMs)} pro Aufgabe.</p>
        <p className="muted">{advice(set)}</p>
        <button className="primary" onClick={onStop}>Zur Übersicht</button>
      </div>
    )
  }

  const color = p.fen.split(' ')[1] === 'w' ? 'black' : 'white'
  const finish = async (ok: boolean) => {
    if (result) return
    const ms = Date.now() - startedAt.current
    setRes({ id: p.id, r: ok ? 'ok' : 'fail' })
    if (!ok) signalWrong()
    await recordPuzzle(p, ok)
    if (ok) await addXp(5)
    const next = record(set, p.id, ok, ms, today())
    // Richtig gelöst: direkt weiter (Tempo ist Teil der Methode). Falsch: Lösung ansehen, dann weiter.
    if (ok) window.setTimeout(() => void onChange(next), 450)
    else failMs.current = ms
  }

  return (
    <div className="train">
      <div className="train-board">
        <LineTrainer key={p.id} fen={p.fen} line={p.moves} color={color} acceptAnyMate onResult={(r: LineResult) => void finish(r.clean)} onWrong={(uci, expected, _ply, fen) => { const id = p.id; void finish(false); void explainMove(fen, uci, expected, false).then((text) => setWhy({ id, text })) }} revealSignal={result === 'fail' ? 1 : 0} />
      </div>
      <aside className="panel train-side">
        <button className="link" onClick={onStop}>← Pause</button>
        <p className="muted">Durchgang {cycleNo} · Aufgabe {c.done + 1} von {c.total} · {c.correct} richtig</p>
        <div className="cycles-progress"><i style={{ width: `${(100 * c.done) / c.total}%` }} /></div>
        <h2>{color === 'white' ? 'Weiß' : 'Schwarz'} am Zug</h2>
        {!result && <p className="muted">Erst sehen, dann ziehen. Nur der erste Versuch zählt.</p>}
        {!result && <button className="secondary" onClick={() => void finish(false)}>Ich sehe es nicht</button>}
        {result === 'ok' && <div className="feedback good"><p>Richtig.</p></div>}
        {result === 'fail' && (
          <div className="feedback bad">
            {why?.id === p.id && <p>{why.text}</p>}
            <p>Der grüne Pfeil zeigt die Lösung. Motiv: {THEME_NAMES[p.themes[0]] ?? 'Taktik'}. Im nächsten Durchgang kommt diese Stellung wieder.</p>
            <button className="primary" onClick={() => void onChange(record(set, p.id, false, failMs.current, today()))}>Weiter</button>
          </div>
        )}
      </aside>
    </div>
  )
}
