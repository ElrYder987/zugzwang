// Karte für die Übersicht: wo du im Lernpfad stehst und was als Nächstes kommt.
import { useEffect, useState } from 'react'
import { chapterProgress, getPathState, nextStep, nodeTitle, PATH, type PathState } from '../lib/path'
import { getProgress, type Progress } from '../lib/progress'

export function PathCard({ onOpen }: { onOpen: () => void }) {
  const [state, setState] = useState<PathState | null>(null)
  const [progress, setProgress] = useState<Progress | null>(null)
  useEffect(() => {
    getPathState().then(setState)
    getProgress().then(setProgress)
  }, [])
  if (!state || !progress) return null
  const next = nextStep(state, progress)
  const pct = next ? Math.round(100 * chapterProgress(next.chapter, state, progress)) : 100
  return (
    <button className="panel path-card" onClick={onOpen}>
      <div>
        <span className="eyebrow">Roter Faden{next ? ` · Kapitel ${next.index + 1} von ${PATH.length}` : ''}</span>
        <strong>{next ? next.chapter.title : 'Alle Kapitel bestanden'}</strong>
        <span className="muted">{next ? `Als Nächstes: ${nodeTitle(next.node)}` : 'Wiederhole Tests, damit die Muster frisch bleiben.'}</span>
      </div>
      <div className="path-bar"><div style={{ width: `${pct}%` }} /></div>
    </button>
  )
}
