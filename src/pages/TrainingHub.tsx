// Training: alle Übungsbereiche auf einen Blick, mit Schnellstart, Rang und farbigen Spielmodi.
import { useEffect, useState, type CSSProperties } from 'react'
import type { View } from '../App'
import { AreaTiles, useTrainingState, type Area } from '../components/AreaTiles'
import { LESSONS } from '../lessons/content'
import { chapterProgress, getPathState, nextStep, nodeTitle, PATH, type PathState } from '../lib/path'
import { levelOf, rankOf } from '../lib/progress'

const TARGET: Record<Area, View> = {
  fehler: { name: 'train' }, taktik: { name: 'puzzles' }, eroeffnung: { name: 'openings' }, endspiel: { name: 'lessons' }, brettblick: { name: 'vision' },
}

const fmt = (n: number) => n.toLocaleString('de-DE').replace(/\./g, ' ')

function greeting(h = new Date().getHours()) {
  if (h < 5) return 'Noch wach? Eine Runde geht immer.'
  if (h < 11) return 'Guten Morgen. Kopf frisch, Brett frei.'
  if (h < 17) return 'Kurze Pause? Perfekt für ein paar Züge.'
  if (h < 22) return 'Guten Abend. Zeit für ein bisschen Schach.'
  return 'Späte Runde? Locker bleiben.'
}

export function TrainingHub({ onOpen }: { onOpen: (v: View) => void }) {
  const state = useTrainingState()
  const [path, setPath] = useState<PathState | null>(null)
  useEffect(() => { getPathState().then(setPath) }, [])

  const xp = state.progress?.xp ?? 0
  const lvl = levelOf(xp)
  const done = state.progress?.lessonsDone ?? []
  const lessonsDone = LESSONS.filter((l) => done.includes(l.id)).length
  const next = path && state.progress ? nextStep(path, state.progress) : null
  const pathPct = next && path && state.progress ? Math.round(100 * chapterProgress(next.chapter, path, state.progress)) : 100

  // Schnellstart: das Sinnvollste zuerst. Eigene Fehler vor allem anderen.
  const quick: { label: string; view: View; area: string } = state.mistakesDue
    ? { label: `${state.mistakesDue} eigene Fehler üben`, view: { name: 'train' }, area: 'var(--area-fehler)' }
    : state.openingDue
      ? { label: `${state.openingDue} Eröffnungslinien wiederholen`, view: { name: 'openings' }, area: 'var(--area-eroeffnung)' }
      : { label: 'Puzzles in deinem Schwerpunkt', view: { name: 'puzzles' }, area: 'var(--area-taktik)' }

  return (
    <div className="hub">
      <section className="hub-hero">
        <div className="hub-hero__text">
          <span className="eyebrow">Training</span>
          <h1>{greeting()}</h1>
          <button className="primary hub-hero__go" style={{ '--go': quick.area } as CSSProperties} onClick={() => onOpen(quick.view)}>
            <span className="emo">🚀</span> {quick.label}
          </button>
        </div>
        <button className="hub-rank" onClick={() => onOpen({ name: 'ranks' })} title="Alle Ränge ansehen">
          <span className="hub-rank__badge">{lvl.level}</span>
          <span className="hub-rank__text">
            <small>Dein Rang</small>
            <strong>{rankOf(lvl.level)}</strong>
            <span className="hub-rank__bar"><i style={{ width: `${(100 * lvl.into) / lvl.needed}%` }} /></span>
            <small>{fmt(xp)} XP · noch {fmt(lvl.needed - lvl.into)} bis {rankOf(lvl.level + 1)}</small>
          </span>
          <span className="hub-rank__more">🪜 Alle Ränge</span>
        </button>
      </section>

      <h2 className="hub-title"><span className="emo">🎯</span> Deine Bereiche</h2>
      <AreaTiles state={state} onPick={(a) => onOpen(TARGET[a])} />

      <h2 className="hub-title"><span className="emo">🎮</span> Spielmodi</h2>
      <div className="bento">
        <button className="bento-card bento-card--path" onClick={() => onOpen({ name: 'path' })}>
          <span className="bento-card__emo">🧭</span>
          <span className="bento-card__eyebrow">Roter Faden{next ? ` · Kapitel ${next.index + 1}/${PATH.length}` : ''}</span>
          <strong>{next ? next.chapter.title : 'Alle Kapitel bestanden'}</strong>
          <span className="bento-card__sub">{next ? `Als Nächstes: ${nodeTitle(next.node)}` : 'Wiederhole Tests, damit die Muster frisch bleiben.'}</span>
          <span className="bento-card__bar"><i style={{ width: `${pathPct}%` }} /></span>
        </button>
        <button className="bento-card bento-card--sprint" onClick={() => onOpen({ name: 'sprint' })}>
          <span className="bento-card__emo">⚡</span>
          <span className="bento-card__big">3:00</span>
          <strong>Puzzle-Sprint</strong>
          <span className="bento-card__sub">3 Fehler, dann ist Schluss. Jeder Treffer macht es schwerer.</span>
        </button>
        <button className="bento-card bento-card--cycles" onClick={() => onOpen({ name: 'cycles' })}>
          <span className="bento-card__emo">🔁</span>
          <strong>Taktik-Zyklen</strong>
          <span className="bento-card__sub">Ein festes Set, mehrmals durch, bis du die Muster sofort siehst.</span>
        </button>
        <button className="bento-card bento-card--mine" onClick={() => onOpen({ name: 'mine' })}>
          <span className="bento-card__emo">♟️</span>
          <strong>Aus deinen Partien</strong>
          <span className="bento-card__sub">Vorteil verwerten, verteidigen, den Patzer erkennen.</span>
        </button>
        <button className="bento-card bento-card--guess" onClick={() => onOpen({ name: 'guess' })}>
          <span className="bento-card__emo">🎯</span>
          <strong>Zug raten</strong>
          <span className="bento-card__sub">Spiel aktuelle Profipartien nach und finde ihre Züge.</span>
        </button>
        <button className="bento-card bento-card--daily" onClick={() => onOpen({ name: 'daily' })}>
          <span className="bento-card__emo">🌟</span>
          <strong>Rätsel des Tages</strong>
          <span className="bento-card__sub">Jeden Tag ein neues.</span>
        </button>
        <button className="bento-card bento-card--lessons" onClick={() => onOpen({ name: 'lessons' })}>
          <span className="bento-card__emo">🎓</span>
          <span className="bento-card__big">{lessonsDone}<small>/{LESSONS.length}</small></span>
          <strong>Lektionen</strong>
          <span className="bento-card__sub">Taktik, Mattbilder, Endspiele, Strategie.</span>
        </button>
        <button className="bento-card bento-card--bot" onClick={() => onOpen({ name: 'play' })}>
          <span className="bento-card__emo">⚔️</span>
          <strong>Gegen den Bot</strong>
          <span className="bento-card__sub">Mit Coach, der vor Patzern warnt.</span>
        </button>
        <button className="bento-card bento-card--games" onClick={() => onOpen({ name: 'home' })}>
          <span className="bento-card__emo">🔍</span>
          <strong>Partien analysieren</strong>
          <span className="bento-card__sub">chess.com-Partien Zug für Zug, mit Brilliant bis Blunder.</span>
        </button>
        <button className="bento-card bento-card--stats" onClick={() => onOpen({ name: 'stats' })}>
          <span className="bento-card__emo">📊</span>
          <strong>Statistik</strong>
          <span className="bento-card__sub">Wo du Punkte liegen lässt.</span>
        </button>
      </div>
    </div>
  )
}
