// Kleine Anzeige in der Kopfzeile, solange Partien geladen oder analysiert werden,
// und ein Hinweis, wenn der Geräte-Sync klemmt.
import { useEffect, useState } from 'react'
import { subscribeSync, type SyncState } from '../lib/autosync'
import { subscribeCloud, type CloudState } from '../lib/cloudsync'

export function SyncStatus() {
  const [s, setS] = useState<SyncState>({ phase: 'idle' })
  const [cloud, setCloud] = useState<CloudState>({ connected: false, phase: 'off' })
  useEffect(() => subscribeSync(setS), [])
  useEffect(() => subscribeCloud(setCloud), [])
  if (s.phase === 'idle' || s.phase === 'error') {
    if (cloud.phase !== 'error') return null
    return (
      <a className="sync-pill sync-pill--warn" href="#/look" title={cloud.message}>Sync klemmt</a>
    )
  }
  const text = s.phase === 'import' ? 'Hole Partien …' : s.progress ? `Analysiere ${s.progress.game}/${s.progress.games}` : 'Analysiere …'
  return <span className="sync-pill" title="Neue chess.com-Partien werden im Hintergrund analysiert">{text}</span>
}
