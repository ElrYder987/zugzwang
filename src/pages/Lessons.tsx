// Übersicht aller Lektionen nach Kategorie, mit Fortschritt.
import { useEffect, useState } from 'react'
import { LESSONS } from '../lessons/content'
import { CATEGORY_NAMES, type Category } from '../lessons/types'
import { completeLesson, getProgress } from '../lib/progress'
import { LessonPlayer } from './LessonPlayer'
import { MiniBoard } from '../components/MiniBoard'
import { Board } from '../components/Board'
import type { Lesson } from '../lessons/types'

/** Erste Stellung einer Lektion als Vorschaubild. */
function thumbFen(l: Lesson): { fen: string; flip: boolean } | null {
  for (const st of l.steps) {
    const s = st as { fen?: string; orientation?: 'white' | 'black' }
    if (s.fen) return { fen: s.fen, flip: s.orientation === 'black' }
  }
  return null
}

export function Lessons({ initialId, filter, onExit, onAbort }: { initialId?: string; filter?: Category[]; onExit?: () => void; onAbort?: () => void }) {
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
        backLabel={onAbort ? 'Heute trainieren' : undefined}
        onBack={() => (onExit && initialId ? (onAbort ?? onExit)() : setOpen(null))}
        onDone={async () => {
          await completeLesson(lesson.id)
          if (onExit && initialId) onExit()
          else setOpen(null)
        }}
      />
    )
  }
  const cats = (Object.keys(CATEGORY_NAMES) as Category[]).filter((c) => (!filter || filter.includes(c)) && LESSONS.some((l) => l.category === c))
  return <Overview cats={cats} done={done} title={filter?.length === 1 ? CATEGORY_NAMES[filter[0]] : 'Lektionen'} onOpen={setOpen} />
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

function Overview({ cats, done, title, onOpen }: { cats: Category[]; done: string[]; title: string; onOpen: (id: string) => void }) {
  const [pick, setPick] = useState<string | null>(null)
  const [openCat, setOpenCat] = useState<Category | '' | null>(null)
  const all = LESSONS.filter((l) => cats.includes(l.category))
  const sel = all.find((l) => l.id === pick) ?? all.find((l) => !done.includes(l.id)) ?? all[0]
  if (!sel) return <section className="panel hero"><h1>{title}</h1><p className="muted">Hier gibt es noch keine Lektionen.</p></section>
  const shownCat = openCat ?? sel.category
  const t = thumbFen(sel)
  const isDone = done.includes(sel.id)
  const nDone = all.filter((l) => done.includes(l.id)).length
  return (
    <div className="train train--preview">
      <div className="train-board">
        <Board fen={t?.fen ?? START} orientation={t?.flip ? 'black' : 'white'} />
      </div>
      <aside className="panel train-side og-side">
        <h1 className="og-title">{title}</h1>
        <div className="og-body">
          <div className="og-progress"><span><b>{nDone}</b> von {all.length} abgeschlossen</span><span className="og-bar"><i style={{ width: `${(100 * nDone) / all.length}%` }} /></span></div>
          <div className="og-current">
            <small>{CATEGORY_NAMES[sel.category]} · ab Elo {sel.level}</small>
            <b>{sel.title}</b>
            <p className="op-idea">{sel.summary}</p>
            <small>{sel.steps.length} Schritte{isDone ? ' · schon abgeschlossen' : ''}</small>
          </div>
          <button className={`${isDone ? 'secondary' : 'primary big-btn'} og-go`} onClick={() => onOpen(sel.id)}>{isDone ? 'Nochmal machen' : 'Starten'}</button>
          <div className="op-groups">
            {cats.map((c) => {
              const ls = LESSONS.filter((l) => l.category === c)
              const open = c === shownCat
              return (
                <div key={c} className={`op-group ${open ? 'open' : ''}`}>
                  <button className="op-group-head" aria-expanded={open} onClick={() => setOpenCat(open ? '' : c)}>
                    <span>{CATEGORY_NAMES[c]}</span>
                    <small>{ls.filter((l) => done.includes(l.id)).length}/{ls.length}</small>
                    <i aria-hidden>›</i>
                  </button>
                  {open && (
                    <ol className="og-list">
                      {ls.map((l) => {
                        const th = thumbFen(l)
                        return (
                          <li key={l.id}>
                            <button className={`og-row ${l.id === sel.id ? 'on' : ''}`} onClick={() => setPick(l.id)} onDoubleClick={() => onOpen(l.id)}>
                              {th ? <MiniBoard fen={th.fen} flip={th.flip} /> : <span className="og-thumb-empty"><img src={`${import.meta.env.BASE_URL}pieces/celtic/wN.svg`} alt="" /></span>}
                              <span>
                                <b>{l.title}</b>
                                <small>ab Elo {l.level}</small>
                              </span>
                              {done.includes(l.id) ? <em className="og-ok">✓</em> : null}
                            </button>
                          </li>
                        )
                      })}
                    </ol>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </aside>
    </div>
  )
}
