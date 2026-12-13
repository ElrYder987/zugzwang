// Aufwärmen vor dem Spielen: drei Aufgaben zu deinem häufigsten Fehler, dann eine Erinnerung für die Partie.
// Zwei bis drei Minuten. Ziel: Die ersten Züge der echten Partie nicht im Halbschlaf spielen.
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { View } from '../App'
import { db } from '../lib/db'
import { weekFocus } from '../lib/week'
import type { MistakeKind } from '../lib/analyze'
import { PuzzleSession } from './Puzzles'

const THEME_FOR: Record<MistakeKind, string> = {
  hanging: 'hangingPiece',
  missed_punish: 'hangingPiece',
  allowed_mate: 'mateIn1',
  missed_mate: 'mateIn1',
  other: 'fork',
}

export const CHECKLIST = [
  'Nach jedem Zug des Gegners: Was hat sich verändert? Was greift er an?',
  'Vor jedem eigenen Zug: Schach, Schlag, Drohung, für beide Seiten.',
  'Bevor du loslässt: Was kann er nach meinem Zug schlagen?',
]

export function Warmup({ onOpen }: { onOpen: (v: View) => void }) {
  const data = useLiveQuery(async () => ({ games: await db.games.toArray(), cards: await db.cards.toArray() }), [])
  const [stage, setStage] = useState<'puzzles' | 'go'>('puzzles')
  const [score, setScore] = useState<{ solved: number; total: number } | null>(null)
  if (!data) return <p className="muted">Lade …</p>
  const focus = weekFocus(data.games, data.cards)
  const theme = THEME_FOR[focus?.kind ?? 'hanging']

  if (stage === 'puzzles') {
    return <PuzzleSession theme={theme} limit={3} onFinished={(solved, total) => { setScore({ solved, total }); setStage('go') }} />
  }
  return (
    <div className="warmup">
      <section className="panel hero">
        <div>
          <h1>Bereit für die Partie</h1>
          <p className="muted">{score ? `${score.solved} von ${score.total} Aufgaben gelöst. ` : ''}Nimm diese drei Fragen mit ans Brett.</p>
        </div>
      </section>
      <section className="panel warmup__list">
        {focus && <p className="warmup__focus"><b>Dein häufigster Fehler zuletzt:</b> {focus.text}</p>}
        <ol>{CHECKLIST.map((c) => <li key={c}>{c}</li>)}</ol>
        <div className="row">
          <button className="primary" onClick={() => window.open('https://www.chess.com/play/online', '_blank', 'noopener')}>Auf chess.com spielen</button>
          <button className="secondary" onClick={() => onOpen({ name: 'play' })}>Gegen den Bot</button>
          <button className="link" onClick={() => { setScore(null); setStage('puzzles') }}>Noch drei Aufgaben</button>
        </div>
      </section>
    </div>
  )
}
