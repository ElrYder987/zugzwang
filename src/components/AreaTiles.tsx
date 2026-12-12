// Die fünf farbigen Bereichskacheln mit großer Figur als Illustration.
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { LESSONS } from '../lessons/content'
import { db } from '../lib/db'
import { getOpeningCards, LINES } from '../lib/openings'
import { getProgress, type Progress } from '../lib/progress'
import { getPuzzleStats, THEME_NAMES, THEMES_FOR_KIND, type PuzzleStats } from '../lib/puzzles'
import { isDue, reviveCard } from '../lib/srs'

export type Area = 'fehler' | 'taktik' | 'eroeffnung' | 'endspiel' | 'brettblick'

export const VISION_ROTATION = ['threat', 'hanging', 'cct', 'blind', 'threat', 'calc', 'knight', 'cct', 'memory', 'threat', 'blind', 'coords', 'calc', 'colors', 'eval'] as const
const VISION_NAMES: Record<(typeof VISION_ROTATION)[number], string> = {
  threat: 'Was droht?', cct: 'Schach & Schlag', blind: 'Blindpartie', calc: 'Vorausrechnen', hanging: 'Hängende Figuren', coords: 'Koordinaten', knight: 'Springer-Wege', memory: 'Stellungsgedächtnis', colors: 'Feldfarben', eval: 'Bewertung schätzen',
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

  const mistakesDue = (cards ?? []).filter((c) => !c.dismissed && isDue(reviveCard(c.card))).length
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
  const tiles: { area: Area; eyebrow: string; name: string; count: string }[] = [
    { area: 'fehler', eyebrow: 'Aus deinen Partien', name: 'Meine Fehler', count: state.mistakesDue ? `${Math.min(20, state.mistakesDue)} für heute` : 'Nichts fällig' },
    { area: 'taktik', eyebrow: 'Dein Schwerpunkt', name: 'Taktik', count: `${THEME_NAMES[state.theme] ?? 'Mix'} · ${Math.round(state.stats?.rating ?? 900)}` },
    { area: 'eroeffnung', eyebrow: state.openingDue ? `${state.openingDue} Linien fällig` : `${state.openingNew} neue Linien`, name: 'Eröffnungen', count: state.openingDue ? 'Wiederholen' : 'Neue Linie' },
    { area: 'endspiel', eyebrow: state.nextEndgame.title.split(/[:(]/)[0].trim(), name: 'Endspiel', count: `Lektion ${state.endgameIndex}/${state.endgameTotal}` },
    { area: 'brettblick', eyebrow: state.visionName, name: 'Brettblick', count: '2 Minuten' },
  ]
  return (
    <div className="area-tiles">
      {tiles.map((t) => (
        <button key={t.area} className={`zz-tile zz-tile--${t.area}`} onClick={() => onPick(t.area)}>
          <span className="zz-tile__pattern" />
          <span>
            <span className="zz-tile__eyebrow">{t.eyebrow}</span>
            <span className="zz-tile__name">{t.name}</span>
          </span>
          <span className="zz-tile__meta"><span className="zz-tile__count">{t.count}</span></span>
          <img className="zz-tile__art" src={`${import.meta.env.BASE_URL}pieces/celtic/${ART[t.area]}.svg`} alt="" />
        </button>
      ))}
    </div>
  )
}
