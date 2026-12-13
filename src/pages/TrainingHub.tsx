// Training: alle Übungsbereiche und Spielmodi auf einen Blick, nach Lernen, Üben und Spielen sortiert.
import { useEffect, useState } from 'react'
import type { View } from '../App'
import { AreaTiles, useTrainingState, type Area } from '../components/AreaTiles'
import { LESSONS } from '../lessons/content'
import { chapterProgress, getPathState, nextStep, nodeTitle, type PathState } from '../lib/path'

const TARGET: Record<Area, View> = {
  fehler: { name: 'train' }, taktik: { name: 'puzzles' }, eroeffnung: { name: 'openings' }, endspiel: { name: 'lessons' }, brettblick: { name: 'vision' },
}

export function TrainingHub({ onOpen }: { onOpen: (v: View) => void }) {
  const state = useTrainingState()
  const [path, setPath] = useState<PathState | null>(null)
  useEffect(() => { getPathState().then(setPath) }, [])

  const done = state.progress?.lessonsDone ?? []
  const lessonsDone = LESSONS.filter((l) => done.includes(l.id)).length
  const next = path && state.progress ? nextStep(path, state.progress) : null
  const pathPct = next && path && state.progress ? Math.round(100 * chapterProgress(next.chapter, path, state.progress)) : 100

  const groups: { title: string; items: { view: View; piece: string; title: string; text: string; meta?: string; pct?: number }[] }[] = [
    {
      title: 'Lernen',
      items: [
        { view: { name: 'path' }, piece: 'wK', title: 'Lernpfad', text: next ? `Kapitel ${next.index + 1}: ${next.chapter.title}` : 'Alle Kapitel bestanden', meta: next ? `Als Nächstes: ${nodeTitle(next.node)}` : undefined, pct: pathPct },
        { view: { name: 'lessons' }, piece: 'wB', title: 'Lektionen', text: 'Kurze Einheiten zu Taktik, Checkmate, Endspiel und Strategie.', meta: `${lessonsDone} von ${LESSONS.length} geschafft` },
      ],
    },
    {
      title: 'Üben',
      items: [
        { view: { name: 'daily' }, piece: 'wP', title: 'Rätsel des Tages', text: 'Jeden Tag ein neues.' },
        { view: { name: 'sprint' }, piece: 'wN', title: 'Puzzle-Sprint', text: '3 Minuten. Nach 3 Fehlern ist Schluss.' },
        { view: { name: 'cycles' }, piece: 'wR', title: 'Taktik-Set', text: 'Dieselben Aufgaben mehrmals, bis du sie sofort siehst.' },
        { view: { name: 'guess' }, piece: 'wQ', title: 'Zug raten', text: 'Finde die Züge aus Profipartien.' },
      ],
    },
    {
      title: 'Spielen',
      items: [
        { view: { name: 'warmup' }, piece: 'bN', title: 'Aufwärmen vor dem Spielen', text: 'Drei Aufgaben zu deinem häufigsten Fehler und drei Fragen für die Partie. Zwei Minuten.' },
        { view: { name: 'play' }, piece: 'bK', title: 'Gegen den Bot', text: '12 Gegner von 250 bis 2300. Der Coach warnt vor Patzern.' },
      ],
    },
  ]

  return (
    <div className="hub2">
      <header className="hub2-head">
        <h1>Training</h1>
        <p className="muted">Such dir aus, was du üben willst. Den Tagesplan findest du in der Übersicht.</p>
      </header>

      <h2 className="hub2-title">Bereiche</h2>
      <AreaTiles state={state} onPick={(a) => onOpen(TARGET[a])} />

      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="hub2-title">{g.title}</h2>
          <div className="hub2-grid">
            {g.items.map((it) => (
              <button key={it.title} className="panel hub2-item" onClick={() => onOpen(it.view)}>
                <img src={`${import.meta.env.BASE_URL}pieces/celtic/${it.piece}.svg`} alt="" />
                <span className="hub2-item__text">
                  <b>{it.title}</b>
                  <span>{it.text}</span>
                  {it.meta && <small>{it.meta}</small>}
                  {it.pct !== undefined && <span className="hub2-bar"><i style={{ width: `${it.pct}%` }} /></span>}
                </span>
                <span className="plan-row__go" aria-hidden>›</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
