// Tagesplan: eine Einheit von etwa 30 Minuten, zusammengestellt aus deinen Schwächen.
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import type { View } from '../App'
import { LESSONS } from '../lessons/content'
import { db } from '../lib/db'
import { getOpeningCards, LINES } from '../lib/openings'
import { getProgress, levelOf, markPlanBlock, streak, today, type Progress } from '../lib/progress'
import { THEME_NAMES, THEMES_FOR_KIND } from '../lib/puzzles'
import { isDue, reviveCard } from '../lib/srs'
import { Lessons } from './Lessons'
import { Openings } from './Openings'
import { PuzzleSession } from './Puzzles'
import { Train } from './Train'
import { Vision } from './Vision'

type Block = 'openings' | 'mistakes' | 'tactics' | 'vision' | 'lesson' | 'game'

const VISION_ROTATION = ['hanging', 'coords', 'knight', 'memory', 'colors', 'eval'] as const

function dayNumber() {
  return Math.floor(Date.now() / 86400000)
}

export function Today({ onOpen }: { onOpen: (v: View) => void }) {
  const [progress, setProgress] = useState<Progress | null>(null)
  const [active, setActive] = useState<Block | null>(null)
  const [openingDue, setOpeningDue] = useState(0)
  const cards = useLiveQuery(() => db.cards.toArray(), [])

  useEffect(() => {
    getProgress().then(setProgress)
    getOpeningCards().then((c) => setOpeningDue(LINES.filter((l) => c[l.id] && isDue(c[l.id])).length))
  }, [active])

  const mistakesDue = (cards ?? []).filter((c) => !c.dismissed && isDue(reviveCard(c.card))).length
  const theme = useMemo(() => {
    const counts = new Map<string, number>()
    for (const c of cards ?? []) counts.set(c.kind, (counts.get(c.kind) ?? 0) + 1)
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
    const options = top ? THEMES_FOR_KIND[top] : ['hangingPiece', 'fork', 'mateIn1', 'pin', 'mateIn2', 'skewer']
    return options[dayNumber() % options.length]
  }, [cards])
  const vision = VISION_ROTATION[dayNumber() % VISION_ROTATION.length]
  const nextLesson = progress ? LESSONS.find((l) => !progress.lessonsDone.includes(l.id)) ?? LESSONS[dayNumber() % LESSONS.length] : null

  if (!progress) return <p className="muted">Lade …</p>
  const doneToday = progress.plan[today()] ?? []
  const finish = async (b: Block) => {
    await markPlanBlock(b)
    setActive(null)
  }

  if (active === 'openings') return <Openings onlyDue onFinished={() => finish('openings')} />
  if (active === 'mistakes') return <Train onOpen={onOpen} limit={5} onFinished={() => finish('mistakes')} />
  if (active === 'tactics') return <PuzzleSession theme={theme} limit={6} onBack={() => setActive(null)} onFinished={() => finish('tactics')} />
  if (active === 'vision') return <Vision initial={vision} onFinished={() => finish('vision')} />
  if (active === 'lesson' && nextLesson) return <Lessons initialId={nextLesson.id} onExit={() => finish('lesson')} />

  const blocks: { id: Block; title: string; text: string; minutes: number; disabled?: boolean }[] = [
    { id: 'openings', title: 'Eröffnungen wiederholen', text: openingDue ? `${openingDue} Linien fällig` : 'Nichts fällig: lerne eine neue Linie', minutes: 4 },
    { id: 'mistakes', title: 'Deine Fehler', text: mistakesDue ? `${mistakesDue} Karten aus deinen Partien fällig` : 'Keine fälligen Karten', minutes: 6 },
    { id: 'tactics', title: `Taktik: ${THEME_NAMES[theme]}`, text: '6 Puzzles zu deinem Schwerpunkt', minutes: 8 },
    { id: 'vision', title: 'Brettblick', text: 'Eine kurze Übung für den Kopf', minutes: 3 },
    { id: 'lesson', title: `Lektion: ${nextLesson?.title}`, text: nextLesson?.summary ?? '', minutes: 7 },
    { id: 'game', title: 'Eine langsame Partie', text: 'Trainingspartie mit Coach oder 15+10 auf chess.com', minutes: 20 },
  ]
  const lvl = levelOf(progress.xp)
  const days = streak(progress.days)
  const doneCount = blocks.filter((b) => doneToday.includes(b.id)).length

  return (
    <div>
      <section className="panel hero">
        <div>
          <h1>Dein Training heute</h1>
          <p className="muted">{doneCount === blocks.length ? 'Alles erledigt. Stark!' : `${doneCount} von ${blocks.length} Blöcken erledigt · etwa ${blocks.filter((b) => !doneToday.includes(b.id)).reduce((s, b) => s + b.minutes, 0)} Minuten übrig`}</p>
        </div>
        <div className="hero-stats">
          <div className="stat"><span className="big">🔥 {days}</span><span className="muted">Tage in Folge</span></div>
          <div className="stat">
            <span className="big">Lv {lvl.level}</span>
            <div className="xpbar"><div style={{ width: `${(100 * lvl.into) / lvl.needed}%` }} /></div>
            <span className="muted">{lvl.into}/{lvl.needed} XP</span>
          </div>
        </div>
      </section>
      <div className="plan">
        {blocks.map((b, i) => {
          const done = doneToday.includes(b.id)
          return (
            <button
              key={b.id}
              className={`plan-block ${done ? 'done' : ''}`}
              onClick={() => (b.id === 'game' ? (markPlanBlock('game'), onOpen({ name: 'play' })) : b.id === 'openings' && !openingDue ? onOpen({ name: 'openings' }) : setActive(b.id))}
            >
              <span className="plan-num">{done ? '✓' : i + 1}</span>
              <span className="plan-body">
                <strong>{b.title}</strong>
                <span className="muted">{b.text}</span>
              </span>
              <span className="muted">{b.minutes} min</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
