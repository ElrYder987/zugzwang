// Spielt eine Lektion Schritt für Schritt ab. Jeder Schritt verlangt eine Aktion auf dem Brett oder eine Antwort.
import type { Hint } from '../lib/hint'
import { useMemo, useRef, useState } from 'react'
import type { Square } from 'chess.js'
import { Board } from '../components/Board'
import { LineTrainer, type LineResult } from '../components/LineTrainer'
import { PlayVsEngine, type Culprit, type PlayControl, type PlayResult } from '../components/PlayVsEngine'
import { PlayActions, PlayFeedback } from '../components/PlayFeedback'
import { hangingPieces, hangingReason } from '../lib/hanging'
import { signalWrong } from '../lib/progress'
import { playSound } from '../lib/sound'
import type { Lesson, Step } from '../lessons/types'
import { PuzzleSession } from './Puzzles'

export function LessonPlayer({ lesson, onDone, onBack, backLabel = 'Alle Lektionen' }: { lesson: Lesson; onDone: () => void; onBack: () => void; backLabel?: string }) {
  const [index, setIndex] = useState(0)
  const [passed, setPassed] = useState(false)
  // Übersprungene Übungen: Die Lektion zählt erst, wenn alle gelöst sind.
  const [skipped, setSkipped] = useState<Set<number>>(new Set())
  const [retry, setRetry] = useState(false)
  const [end, setEnd] = useState(false)
  const step = lesson.steps[index]
  const done = passed || step.kind === 'info'
  const after = (sk: Set<number>) => (retry ? [...sk].filter((i) => i > index).sort((a, b) => a - b)[0] : index + 1 < lesson.steps.length ? index + 1 : undefined)
  const nextSkipped = (() => {
    const sk = new Set(skipped)
    if (done) sk.delete(index)
    else sk.add(index)
    return sk
  })()
  const finishing = after(nextSkipped) === undefined && nextSkipped.size === 0
  const next = () => {
    const sk = nextSkipped
    setSkipped(sk)
    const to = after(sk)
    if (to !== undefined) {
      setIndex(to)
      setPassed(false)
    } else if (sk.size === 0) onDone()
    else setEnd(true)
  }
  const again = () => {
    setRetry(true)
    setIndex(Math.min(...skipped))
    setPassed(false)
    setEnd(false)
  }
  return (
    <div className="train-shell">
      <div className="panel shell-head">
        <button className="link" onClick={onBack}>← {backLabel}</button>
        <h2 style={{ marginTop: 8 }}>{lesson.title}</h2>
        <div className="steps-dots">{lesson.steps.map((_, i) => <span key={i} className={skipped.has(i) && (i !== index || end) ? 'skip' : i <= index || end ? 'on' : ''} />)}</div>
      </div>
      {end ? (
        <div className="panel lesson-open">
          <h3>Noch nicht abgeschlossen</h3>
          <p>
            Du hast {skipped.size === 1 ? 'eine Übung' : `${skipped.size} Übungen`} übersprungen. Die Lektion zählt erst, wenn du alle gelöst hast. Tipp und Lösung zeigen sind dabei erlaubt.
          </p>
        </div>
      ) : (
        <StepView key={`${lesson.id}-${index}`} step={step} onPassed={() => { if (!passed && step.kind !== 'puzzles') playSound('good'); setPassed(true) }} />
      )}
      <div className="row shell-actions" style={{ justifyContent: 'flex-end' }}>
        {end ? (
          <>
            <button className="link" onClick={onBack}>Später</button>
            <button className="primary" onClick={again}>Jetzt nachholen</button>
          </>
        ) : (
          <>
            {done && <button className="primary" onClick={next}>{finishing ? 'Lektion abschließen' : 'Weiter'}</button>}
            {!done && <button className="link" onClick={next}><span className="emo">⏭️</span>Überspringen</button>}
          </>
        )}
      </div>
    </div>
  )
}

function Text({ text }: { text: string }) {
  return (
    <div className="lesson-text">
      {text.split('\n\n').map((p, i) => (
        <p key={i} dangerouslySetInnerHTML={{ __html: p.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>') }} />
      ))}
    </div>
  )
}

function Layout({ board, side }: { board: React.ReactNode; side: React.ReactNode }) {
  return (
    <div className="train">
      <div className="train-board">{board}</div>
      <aside className="panel train-side">{side}</aside>
    </div>
  )
}

function StepView({ step, onPassed }: { step: Step; onPassed: () => void }) {
  switch (step.kind) {
    case 'info':
      return step.fen ? (
        <Layout board={<Board fen={step.fen} orientation={step.orientation ?? 'white'} arrows={step.arrows} />} side={<Text text={step.text} />} />
      ) : (
        <div className="panel"><Text text={step.text} /></div>
      )
    case 'line':
      return <LineStep step={step} onPassed={onPassed} />
    case 'choice':
      return <ChoiceStep step={step} onPassed={onPassed} />
    case 'squares':
      return <SquaresStep step={step} onPassed={onPassed} />
    case 'play':
      return <PlayStep step={step} onPassed={onPassed} />
    case 'puzzles':
      return (
        <div>
          <div className="panel"><Text text={step.text} /></div>
          <PuzzleSession theme={step.theme} limit={step.count} onFinished={onPassed} />
        </div>
      )
  }
}

function LineStep({ step, onPassed }: { step: Extract<Step, { kind: 'line' }>; onPassed: () => void }) {
  const [result, setResult] = useState<LineResult | null>(null)
  const [wrong, setWrong] = useState(0)
  const [reveal, setReveal] = useState(0)
  const [hintSig, setHintSig] = useState(0)
  const [hint, setHint] = useState<Hint | null>(null)
  // Pfeil der Lösung steht gerade auf dem Brett (bis der Zug gespielt ist)
  const [showing, setShowing] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const color = step.color ?? (step.fen.split(' ')[1] === 'w' ? 'white' : 'black')
  return (
    <Layout
      board={
        <LineTrainer
          key={attempt}
          fen={step.fen}
          line={step.line}
          color={color}
          alternatives={step.alternatives}
          acceptAnyMate
          revealSignal={reveal}
          hintSignal={hintSig}
          onHint={(h) => { setHint(h); if (!h) setShowing(false) }}
          onWrong={() => setWrong((n) => n + 1)}
          onResult={(r) => {
            setShowing(false)
            setResult(r)
            onPassed()
          }}
        />
      }
      side={
        <>
          <Text text={step.text} />
          <p className="muted">Du spielst {color === 'white' ? 'Weiß' : 'Schwarz'}.</p>
          {!result && wrong > 0 && <div className="feedback bad"><p>Noch nicht. {step.hint ?? 'Schau nach Checks, Schlägen und Drohungen.'}</p></div>}
          {!result && hint && !showing && <div className="feedback"><p><strong>Tipp:</strong> {hint.text}</p></div>}
          {!result && showing && <div className="feedback"><p>Der grüne Pfeil zeigt den Zug. Spiel ihn nach, damit sich das Muster einprägt.</p></div>}
          {result && <div className={`feedback ${result.clean ? 'good' : ''}`}><Text text={step.success} /></div>}
          <div className="row">
            {!result && !showing && (hint?.level ?? 0) < 2 && <button className="secondary" onClick={() => setHintSig((n) => n + 1)}>{hint ? 'Noch ein Tipp' : 'Tipp'}</button>}
            {!result && !showing && (wrong > 0 || hint?.level === 2) && <button className="link" onClick={() => { setShowing(true); setReveal((n) => n + 1) }}>Lösung zeigen</button>}
            {result && <button className="secondary" onClick={() => { setResult(null); setWrong(0); setHint(null); setShowing(false); setReveal(0); setAttempt((n) => n + 1) }}>Nochmal</button>}
          </div>
        </>
      }
    />
  )
}

function ChoiceStep({ step, onPassed }: { step: Extract<Step, { kind: 'choice' }>; onPassed: () => void }) {
  const [picked, setPicked] = useState<number | null>(null)
  const [tried, setTried] = useState<Set<number>>(new Set())
  const choose = (i: number) => {
    setPicked(i)
    setTried(new Set(tried).add(i))
    if (step.options[i].correct) onPassed()
    else signalWrong()
  }
  const side = (
    <>
      <Text text={step.text} />
      <div className="choices">
        {step.options.map((o, i) => (
          <button
            key={i}
            className={`choice ${tried.has(i) ? (o.correct ? 'right' : 'wrong') : ''}`}
            disabled={picked !== null && step.options[picked].correct}
            onClick={() => choose(i)}
          >
            {o.text}
          </button>
        ))}
      </div>
      {picked !== null && (
        <div className={`feedback ${step.options[picked].correct ? 'good' : 'bad'}`}><Text text={step.options[picked].explain} /></div>
      )}
    </>
  )
  return step.fen ? <Layout board={<Board fen={step.fen} orientation={step.orientation ?? 'white'} arrows={step.arrows} />} side={side} /> : <div className="panel">{side}</div>
}

function SquaresStep({ step, onPassed }: { step: Extract<Step, { kind: 'squares' }>; onPassed: () => void }) {
  const hangingColor = Array.isArray(step.answer) ? null : step.answer === 'hanging:w' ? 'w' : 'b'
  const answer = useMemo(() => (hangingColor ? hangingPieces(step.fen, hangingColor) : (step.answer as string[])), [step, hangingColor])
  const [picked, setPicked] = useState<string[]>([])
  const [checked, setChecked] = useState(false)
  const correct = checked && picked.length === answer.length && answer.every((s) => picked.includes(s))
  const toggle = (sq: string) => {
    if (correct) return
    setChecked(false)
    setPicked((p) => (p.includes(sq) ? p.filter((x) => x !== sq) : [...p, sq]))
  }
  const check = () => {
    setChecked(true)
    if (picked.length === answer.length && answer.every((s) => picked.includes(s))) onPassed()
    else signalWrong()
  }
  const highlights: Record<string, string> = {}
  for (const s of picked) highlights[s] = checked ? (answer.includes(s) ? 'hl-good' : 'hl-bad') : 'hl-pick'
  if (checked && !correct) for (const s of answer) if (!picked.includes(s)) highlights[s] = 'hl-miss'
  // Nach dem Prüfen zu jedem Fehler ein Satz: warum das Feld hängt oder nicht.
  const reasons = checked && !correct && hangingColor
    ? [...picked.filter((s) => !answer.includes(s)), ...answer.filter((s) => !picked.includes(s))].map((s) => hangingReason(step.fen, s as Square, hangingColor))
    : []
  return (
    <Layout
      board={<Board fen={step.fen} orientation={step.orientation ?? 'white'} onSquare={toggle} highlights={highlights} />}
      side={
        <>
          <Text text={step.text} />
          {hangingColor && <p className="muted"><strong>Hängt</strong> heißt: Der Gegner greift die Figur an, und sie ist nicht gedeckt, oder ein billigerer Angreifer kann sie schlagen. Pawns und King zählen hier nicht.</p>}
          <p className="muted">{hangingColor ? 'Felder anklicken, dann prüfen. Wenn nichts hängt, klickst du nichts an und prüfst direkt.' : 'Feld anklicken, dann prüfen.'}</p>
          <div className="row">
            <button className="primary" onClick={check} disabled={!hangingColor && !picked.length}>{picked.length || !hangingColor ? 'Prüfen' : 'Nichts hängt'}</button>
          </div>
          {checked && (correct
            ? <div className="feedback good"><Text text={step.success} /></div>
            : <div className="feedback bad">
                <p>{hangingColor ? 'Nicht ganz. Rot: hängt nicht. Gelb: hängt, aber übersehen.' : 'Nicht ganz. Rot: falsch. Gelb: das richtige Feld.'}</p>
                {reasons.length > 0 && <ul className="tips">{reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
              </div>)}
        </>
      }
    />
  )
}

function PlayStep({ step, onPassed }: { step: Extract<Step, { kind: 'play' }>; onPassed: () => void }) {
  const [result, setResult] = useState<PlayResult | null>(null)
  const [retry, setRetry] = useState<Culprit | null>(null)
  const [attempt, setAttempt] = useState(0)
  const control = useRef<PlayControl>(null)
  return (
    <Layout
      board={
        <PlayVsEngine
          key={attempt}
          control={control}
          fen={step.fen}
          goal={step.goal}
          maxMoves={step.maxMoves}
          depth={step.depth}
          onResult={(r) => {
            setResult(r)
            setRetry(null)
            if (r.state === 'success') onPassed()
            else if (r.state === 'failed') signalWrong()
          }}
        />
      }
      side={
        <>
          <Text text={step.text} />
          <PlayFeedback result={result} retry={retry}>{result?.state === 'success' && <Text text={step.success} />}</PlayFeedback>
          <PlayActions result={result} onTakeBack={() => { setRetry(result?.culprit ?? null); setResult(null); control.current?.takeBack() }} onRestart={() => { setResult(null); setRetry(null); setAttempt((n) => n + 1) }} />
        </>
      }
    />
  )
}
