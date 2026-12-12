// Übersicht aller Lektionen nach Kategorie, mit Fortschritt.
import { useEffect, useState } from 'react'
import { LESSONS } from '../lessons/content'
import { CATEGORY_NAMES, type Category } from '../lessons/types'
import { completeLesson, getProgress } from '../lib/progress'
import { LessonPlayer } from './LessonPlayer'
import { MiniBoard } from '../components/MiniBoard'
import type { Lesson } from '../lessons/types'

/** Erste Stellung einer Lektion als Vorschaubild. */
function thumbFen(l: Lesson): { fen: string; flip: boolean } | null {
  for (const st of l.steps) {
    const s = st as { fen?: string; orientation?: 'white' | 'black' }
    if (s.fen) return { fen: s.fen, flip: s.orientation === 'black' }
  }
  return null
}

export function Lessons({ initialId, filter, onExit }: { initialId?: string; filter?: Category[]; onExit?: () => void }) {
  const [open, setOpen] = useState<string | null>(initialId ?? null)
  const [done, setDone] = useState<string[]>([])
  useEffect(() => {
    getProgress().then((p) => setDone(p.lessonsDone))
  }, [open])

  const lesson = LESSONS.find((l) => l.id === open)
  if (lesson) {
    return (
      <LessonPlayer
        lesson={lesson}
        onBack={() => (onExit && initialId ? onExit() : setOpen(null))}
        onDone={async () => {
          await completeLesson(lesson.id)
          if (onExit && initialId) onExit()
          else setOpen(null)
        }}
      />
    )
  }
  const cats = (Object.keys(CATEGORY_NAMES) as Category[]).filter((c) => !filter || filter.includes(c))
  return (
    <div>
      <section className="panel hero">
        <div>
          <h1>{filter?.length === 1 ? CATEGORY_NAMES[filter[0]] : 'Lektionen'}</h1>
          <p className="muted">Kurze Einheiten, fast jeder Schritt ist ein Zug auf dem Brett. Alle Stellungen sind mit Stockfish geprüft.</p>
        </div>
        <div className="stat"><span className="big">{done.length}/{LESSONS.length}</span><span className="muted">abgeschlossen</span></div>
      </section>
      {cats.map((c) => (
        <section className="panel" key={c}>
          <h2>{CATEGORY_NAMES[c]}</h2>
          <div className="tiles">
            {LESSONS.filter((l) => l.category === c).map((l) => (
              <button key={l.id} className={`tile tile--thumb ${done.includes(l.id) ? 'done' : ''}`} onClick={() => setOpen(l.id)}>
                {(() => { const t = thumbFen(l); return t ? <MiniBoard fen={t.fen} flip={t.flip} /> : <span className="tile-thumb-empty"><img src={`${import.meta.env.BASE_URL}pieces/celtic/wN.svg`} alt="" /></span> })()}
                <span className="tile-thumb-text">
                  <span className="badge">{done.includes(l.id) ? '✓ erledigt' : `ab Elo ${l.level}`}</span>
                  <strong>{l.title}</strong>
                  <span className="muted">{l.summary}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
