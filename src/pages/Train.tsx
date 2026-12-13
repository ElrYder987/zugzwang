// Training: Stellungen vor deinen eigenen Fehlern, bis der bessere Zug sitzt.
import { Chess } from 'chess.js'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import type { View } from '../App'
import { Board, type Arrow } from '../components/Board'
import { ToMove } from '../components/ToMove'
import { useKeys } from '../lib/useKeys'
import { KIND_TEXT, PHASE_TEXT, uciToSan, type MistakeKind } from '../lib/analyze'
import { db, type TrainingCard } from '../lib/db'
import { getEngine } from '../lib/pipeline'
import { addXp, signalWrong, today } from '../lib/progress'
import { cardQueue, punishQueue } from '../lib/cardqueue'
import { review, reviveCard, type Outcome } from '../lib/srs'
import { winForMover } from '../lib/winprob'
import { hintFor, type Hint } from '../lib/hint'
import { sanShow } from '../lib/explain'
import { prevMove } from '../lib/board'

type State =
  | { step: 'solve' }
  | { step: 'checking' }
  | { step: 'wrong'; tried: string; reply: string | null }
  | { step: 'solved'; tried: string; exact: boolean }
  | { step: 'shown' }

const ACCEPT_LOSS = 5

export function Train({ onOpen, limit, onFinished, kind }: { onOpen: (v: View) => void; limit?: number; onFinished?: () => void; kind?: MistakeKind }) {
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  // Der Block „Gegnerfehler bestrafen“ hält seine Auswahl fest: Sonst rückt nach jeder Karte eine neue nach
  // und der Zähler bleibt stehen.
  const [snapshot, setSnapshot] = useState<string[] | null>(null)
  const [finished, setFinished] = useState<string[]>([])
  useEffect(() => {
    if (kind === 'missed_punish' && cards && snapshot === null) setSnapshot(punishQueue(cards).map((c) => c.id))
  }, [cards, kind, snapshot])
  const due = useMemo(() => {
    if (kind !== 'missed_punish') return cardQueue(cards ?? []).due
    const byId = new Map((cards ?? []).map((c) => [c.id, c]))
    return (snapshot ?? []).filter((id) => !finished.includes(id)).map((id) => byId.get(id)).filter((c) => c !== undefined)
  }, [cards, kind, snapshot, finished])
  // Eine angefangene Karte bleibt stehen, auch wenn sie nach dem Bewerten nicht mehr fällig ist.
  const [pinned, setPinned] = useState<string | null>(null)
  const [solved, setSolved] = useState(0)
  const current = (cards ?? []).find((c) => c.id === pinned) ?? due[0]

  if (!cards || (kind === 'missed_punish' && snapshot === null)) return <p className="muted">Lade Karten …</p>
  if (onFinished && limit !== undefined && solved >= limit) {
    return (
      <div className="panel center">
        <h2>{solved} Fehlerkarten erledigt</h2>
        <button className="primary" onClick={onFinished}>Weiter</button>
      </div>
    )
  }
  if (!current) {
    return (
      <div className="panel center">
        <h2>{cards.length ? 'Für heute alles geübt' : 'Noch keine Stellungen'}</h2>
        <p className="muted">{cards.length ? 'Morgen kommen die nächsten Stellungen aus deinen Partien dran. Neue Partien von chess.com holt die App automatisch.' : 'Hol zuerst deine chess.com-Partien. Die App findet darin die Züge, bei denen es etwas Besseres gab.'}</p>
        {onFinished ? <button className="primary" onClick={onFinished}>Weiter</button> : !cards.length && <button className="primary" onClick={() => onOpen({ name: 'home' })}>Partien holen</button>}
      </div>
    )
  }
  return <Puzzle key={current.id} card={current} remaining={due.length} onPin={setPinned} onDone={() => { setFinished((f) => [...f, current.id]); setPinned(null); setSolved((n) => n + 1) }} onOpen={onOpen} />
}

function Puzzle({ card, remaining, onPin, onDone, onOpen }: { card: TrainingCard; remaining: number; onPin: (id: string) => void; onDone: () => void; onOpen: (v: View) => void }) {
  // Der Zug des Gegners davor: ohne ihn fehlt bei „Gegnerfehler bestrafen“ der wichtigste Hinweis
  const prev = useLiveQuery(async () => {
    const g = await db.games.get(card.gameId)
    return g ? prevMove(g.pgn, card.ply, card.fenBefore) : null
  }, [card.id])
  const [state, setState] = useState<State>({ step: 'solve' })
  const [attempts, setAttempts] = useState(0)
  const [fen, setFen] = useState(card.fenBefore)
  const [hint, setHint] = useState<Hint | null>(null)
  const showHint = () => {
    onPin(card.id)
    setHint(hintFor(card.fenBefore, card.bestUci, hint ? 2 : 1))
    setFen(card.fenBefore)
    setState({ step: 'solve' })
  }

  const finish = async (outcome: Outcome) => {
    const next = review(reviveCard(card.card), outcome)
    await db.cards.update(card.id, {
      card: next,
      reviews: card.reviews + 1,
      lapses: card.lapses + (outcome === 'failed' ? 1 : 0),
      lastOutcome: outcome,
      ...(card.reviews === 0 ? { introduced: today() } : {}),
    })
    await addXp(outcome === 'solved_first_try' ? 15 : 5)
  }

  const onMove = async (uci: string) => {
    onPin(card.id)
    const san = uciToSan(card.fenBefore, uci) ?? uci
    const after = uciAfter(card.fenBefore, uci)
    setFen(after)
    if (uci === card.bestUci) {
      setState({ step: 'solved', tried: san, exact: true })
      await finish(attempts === 0 && !hint ? 'solved_first_try' : 'solved_after_retry')
      return
    }
    // Der Zug aus der Partie ist nie die Lösung, auch wenn eine flache Engine ihn knapp durchwinkt.
    const repeated = san === card.playedSan
    setState({ step: 'checking' })
    const ev = await getEngine().evaluate(after, 12).catch(() => null)
    if (!ev) {
      setFen(card.fenBefore)
      setState({ step: 'solve' })
      return
    }
    const loss = card.winBefore - winForMover(ev.score)
    if (!repeated && loss <= ACCEPT_LOSS) {
      setState({ step: 'solved', tried: san, exact: false })
      await finish(attempts === 0 && !hint ? 'solved_first_try' : 'solved_after_retry')
    } else {
      setAttempts((n) => n + 1)
      signalWrong()
      setState({ step: 'wrong', tried: san, reply: ev.bestMove })
    }
  }

  const retry = () => {
    setFen(card.fenBefore)
    setState({ step: 'solve' })
  }
  const showSolution = async () => {
    setFen(card.fenBefore)
    setState({ step: 'shown' })
    await finish('failed')
  }

  useKeys({
    h: (state.step === 'solve' || state.step === 'wrong') && (hint?.level ?? 0) < 2 && showHint,
    l: (state.step === 'wrong' || (state.step === 'solve' && hint?.level === 2)) && showSolution,
    r: state.step === 'wrong' && retry,
    Enter: (state.step === 'solved' || state.step === 'shown') && onDone,
  })

  const arrows: Arrow[] = []
  if (hint?.level === 2 && state.step === 'solve') arrows.push({ from: hint.square, to: hint.square, color: 'green' })
  if (state.step === 'wrong' && state.reply) arrows.push({ from: state.reply.slice(0, 2), to: state.reply.slice(2, 4), color: 'red' })
  if (state.step === 'shown' || state.step === 'solved')
    arrows.push({ from: card.bestUci.slice(0, 2), to: card.bestUci.slice(2, 4), color: 'green' })

  return (
    <div className="train">
      <div className="train-board">
        <Board fen={state.step === 'shown' ? card.fenBefore : fen} orientation={card.color} interactive={state.step === 'solve'} onMove={onMove} arrows={arrows} lastMove={prev && (fen === card.fenBefore || state.step === 'shown') ? [prev.from, prev.to] : null} />
      </div>
      <aside className="panel train-side og-side">
        <ToMove color={card.color} task={card.kind === 'missed_punish' ? 'Bestrafe den Gegnerfehler' : 'Finde den besseren Zug'} state={state.step === 'solved' ? 'good' : state.step === 'wrong' ? 'bad' : null} />
        <p className="muted pz-meta">{remaining} fällig · {PHASE_TEXT[card.phase]} · {KIND_TEXT[card.kind]}</p>
        <p className="op-idea tr-story">
          {prev && <>Der Gegner hat zuletzt <strong>{sanShow(prev.san)}</strong> gespielt (markiert). </>}In deiner Partie hast du hier <strong>{sanShow(card.playedSan)}</strong> gespielt. Das hat deine Gewinnchance von{' '}
          {card.winBefore.toFixed(0)} % auf {card.winAfter.toFixed(0)} % gesenkt.
        </p>
        <p className="muted og-tip">{card.kind === 'missed_punish' ? 'Der letzte Zug des Gegners war ein Fehler. Was hat er ungedeckt gelassen oder übersehen?' : 'Prüfe zuerst: Was droht der Gegner? Hängt etwas?'}</p>

        {state.step === 'solve' && hint && <div className="feedback"><p><strong>Tipp:</strong> {hint.text}</p></div>}
        {state.step === 'solve' && (
          <div className="row pz-actions tr-actions">
            {(hint?.level ?? 0) < 2
              ? <button className="secondary" onClick={showHint}>{hint ? 'Noch ein Tipp' : 'Tipp'}</button>
              : <button className="link" onClick={showSolution}>Lösung zeigen</button>}
          </div>
        )}
        {state.step === 'checking' && <p>Prüfe deinen Zug …</p>}
        {state.step === 'wrong' && (
          <div className="feedback bad">
            <p><strong>{sanShow(state.tried)}</strong> {state.tried === card.playedSan ? 'hast du in der Partie gespielt. Genau der war das Problem.' : 'reicht nicht.'}{state.reply && <> Der Gegner antwortet <strong>{sanShow(uciToSan(uciAfter(card.fenBefore, uciFromSan(card.fenBefore, state.tried)), state.reply) ?? state.reply)}</strong> (roter Pfeil).</>}</p>
            <div className="row">
              <button onClick={retry}>Nochmal versuchen</button>
              {(hint?.level ?? 0) < 2 && <button className="secondary" onClick={showHint}>{hint ? 'Noch ein Tipp' : 'Tipp'}</button>}
              <button className="link" onClick={showSolution}>Lösung zeigen</button>
            </div>
          </div>
        )}
        {state.step === 'solved' && (
          <div className="feedback good">
            <p><strong>{sanShow(state.tried)}</strong> {state.exact ? 'ist der beste Zug!' : `ist auch stark. Die Engine bevorzugt ${sanShow(card.bestSan)}.`}</p>
            <button className="primary" onClick={onDone}>Weiter</button>
          </div>
        )}
        {state.step === 'shown' && (
          <div className="feedback">
            <p>Besser war <strong>{sanShow(card.bestSan)}</strong> (grüner Pfeil). Die Karte kommt bald wieder.</p>
            <button className="primary" onClick={onDone}>Weiter</button>
          </div>
        )}
        <p className="kbd-hint">Tasten: <kbd>H</kbd> Tipp · <kbd>R</kbd> nochmal · <kbd>L</kbd> Lösung · <kbd>Enter</kbd> weiter</p>
        <div className="row small tr-links">
          <button className="link" onClick={() => onOpen({ name: 'review', gameId: card.gameId, ply: card.ply })}>Ganze Partie ansehen</button>
          <button className="link" onClick={async () => { await db.cards.update(card.id, { dismissed: true }); onDone() }}>Nicht mehr zeigen</button>
        </div>
      </aside>
    </div>
  )
}

function uciAfter(fen: string, uci: string): string {
  const c = new Chess(fen)
  c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined })
  return c.fen()
}
function uciFromSan(fen: string, san: string): string {
  const m = new Chess(fen).move(san)
  return `${m.from}${m.to}${m.promotion ?? ''}`
}
