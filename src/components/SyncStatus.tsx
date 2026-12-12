// Kleine Anzeige in der Kopfzeile, solange Partien geladen oder analysiert werden.
import { useEffect, useState } from 'react'
import { subscribeSync, type SyncState } from '../lib/autosync'

export function SyncStatus() {
  const [s, setS] = useState<SyncState>({ phase: 'idle' })
  useEffect(() => subscribeSync(setS), [])
  if (s.phase === 'idle' || s.phase === 'error') return null
  const text = s.phase === 'import' ? 'Hole Partien …' : s.progress ? `Analysiere ${s.progress.game}/${s.progress.games}` : 'Analysiere …'
  return <span className="sync-pill" title="Neue chess.com-Partien werden im Hintergrund analysiert">{text}</span>
}
