// Aufwärmen vor dem Spielen: drei Aufgaben zu deinem häufigsten Fehler, dann eine Erinnerung für die Partie.
// Zwei bis drei Minuten. Ziel: Die ersten Züge der echten Partie nicht im Halbschlaf spielen.
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { View } from '../App'
import { db } from '../lib/db'
import { weekFocus } from '../lib/week'
import type { MistakeKind } from '../lib/analyze'
import { PuzzleSession } from './Puzzles'
import { Board } from '../components/Board'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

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
    return <PuzzleSession theme={theme} limit={3} easier={250} onFinished={(solved, total) => { setScore({ solved, total }); setStage('go') }} />
  }
  return (
    <div className="train train--preview">
      <div className="train-board">
        <Board fen={START} orientation="white" />
      </div>
      <aside className="panel train-side og-side wu-side">
        <h1 className="og-title">Bereit für die Partie</h1>
        <div className="og-body">
          {score && (
            <div className="og-progress"><span><b>{score.solved}</b> von {score.total} Aufgaben gelöst</span><span className="og-bar"><i style={{ width: `${(100 * score.solved) / Math.max(1, score.total)}%` }} /></span></div>
          )}
          {focus && (
            <div className="og-current">
              <small>Dein häufigster Fehler zuletzt</small>
              <p className="op-idea">{focus.text}</p>
            </div>
          )}
          <p className="og-sub">Nimm diese drei Fragen mit ans Brett</p>
          <ol className="wu-list">{CHECKLIST.map((c) => <li key={c}>{c}</li>)}</ol>
        </div>
        <div className="wu-actions">
          <button className="primary big-btn og-go" onClick={() => window.open('https://www.chess.com/play/online', '_blank', 'noopener')}>Auf chess.com spielen</button>
          <div className="tr-links">
            <button className="link" onClick={() => onOpen({ name: 'play' })}>Gegen den Bot spielen</button>
            <button className="link" onClick={() => { setScore(null); setStage('puzzles') }}>Noch drei Aufgaben</button>
          </div>
        </div>
      </aside>
    </div>
  )
}
