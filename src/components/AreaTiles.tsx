// Die fünf farbigen Bereichskacheln mit großer Figur als Illustration.
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { LESSONS } from '../lessons/content'
import { db } from '../lib/db'
import { getOpeningCards, LINES } from '../lib/openings'
import { getProgress, type Progress } from '../lib/progress'
import { getPuzzleStats, THEMES_FOR_KIND, type PuzzleStats } from '../lib/puzzles'
import { isDue } from '../lib/srs'
import { cardQueue } from '../lib/cardqueue'

export type Area = 'fehler' | 'taktik' | 'eroeffnung' | 'endspiel' | 'brettblick'

export const VISION_ROTATION = ['threat', 'hanging', 'cct', 'blind', 'threat', 'calc', 'knight', 'cct', 'memory', 'threat', 'blind', 'coords', 'calc', 'colors', 'eval'] as const
const VISION_NAMES: Record<(typeof VISION_ROTATION)[number], string> = {
  threat: 'Was droht?', cct: 'Check & Schlag', blind: 'Blindpartie', calc: 'Vorausrechnen', hanging: 'Hanging Pieces', coords: 'Koordinaten', knight: 'Knight-Wege', memory: 'Stellungsgedächtnis', colors: 'Feldfarben', eval: 'Bewertung schätzen',
}

export function dayNumber() {
  return Math.floor(Date.now() / 86400000)
}

/** Alles, was Übersicht und Training über den aktuellen Stand wissen müssen. */
export function useTrainingState(refresh: unknown = null) {
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const [progress, setProgress] = useState<Progress | null>(null)
  const [stats, setStats] = useState<PuzzleStats | null>(null)
  const [openingDue, setOpeningDue] = useState(0)
  const [openingNew, setOpeningNew] = useState(0)

  useEffect(() => {
    getProgress().then(setProgress)
    getPuzzleStats().then(setStats)
    getOpeningCards().then((c) => {
      setOpeningDue(LINES.filter((l) => c[l.id] && isDue(c[l.id])).length)
      setOpeningNew(LINES.filter((l) => !c[l.id]).length)
    })
  }, [refresh])

  const mistakesDue = cardQueue(cards ?? []).due.length
  const theme = useMemo(() => {
    const counts = new Map<string, number>()
    for (const c of cards ?? []) counts.set(c.kind, (counts.get(c.kind) ?? 0) + 1)
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
    const options = top ? THEMES_FOR_KIND[top] : ['hangingPiece', 'fork', 'mateIn1', 'pin', 'mateIn2', 'skewer']
    return options[dayNumber() % options.length]
  }, [cards])
  const vision = VISION_ROTATION[dayNumber() % VISION_ROTATION.length]
  const done = progress?.lessonsDone ?? []
  const nextLesson = LESSONS.find((l) => !done.includes(l.id)) ?? LESSONS[dayNumber() % LESSONS.length]
  const endgames = LESSONS.filter((l) => l.category === 'endspiel' || l.category === 'matt')
  const nextEndgame = endgames.find((l) => !done.includes(l.id)) ?? endgames[dayNumber() % endgames.length]
  const endgameIndex = endgames.indexOf(nextEndgame) + 1

  return {
    ready: progress !== null && stats !== null && cards !== undefined,
    cards: cards ?? [], progress, stats, mistakesDue, theme, vision, nextLesson, nextEndgame, endgameIndex, endgameTotal: endgames.length,
    openingDue, openingNew, visionName: VISION_NAMES[vision],
  }
}

export type TrainingState = ReturnType<typeof useTrainingState>

const ART: Record<Area, string> = { fehler: 'wP', taktik: 'wN', eroeffnung: 'wB', endspiel: 'wK', brettblick: 'wR' }

export function AreaTiles({ state, onPick }: { state: TrainingState; onPick: (a: Area) => void }) {
  const tiles: { area: Area; name: string; count: string }[] = [
    { area: 'fehler', name: 'Meine Fehler', count: state.mistakesDue ? `${state.mistakesDue} für heute` : 'Nichts fällig' },
    { area: 'taktik', name: 'Taktik', count: `Wertung ${Math.round(state.stats?.rating ?? 900)}` },
    { area: 'eroeffnung', name: 'Eröffnungen', count: state.openingDue ? `${state.openingDue} wiederholen` : `${state.openingNew} zu lernen` },
    { area: 'endspiel', name: 'Checkmate & Endspiel', count: `Lektion ${state.endgameIndex} von ${state.endgameTotal}` },
    { area: 'brettblick', name: 'Brettblick', count: '2 Minuten' },
  ]
  return (
    <div className="area-tiles">
      {tiles.map((t) => (
        <button key={t.area} className={`zz-tile zz-tile--${t.area}`} onClick={() => onPick(t.area)}>
          <span className="zz-tile__pattern" />
          <span>
            <span className="zz-tile__name">{t.name}</span>
          </span>
          <span className="zz-tile__meta"><span className="zz-tile__count">{t.count}</span></span>
          <img className="zz-tile__art" src={`${import.meta.env.BASE_URL}pieces/celtic/${ART[t.area]}.svg`} alt="" />
        </button>
      ))}
    </div>
  )
}
