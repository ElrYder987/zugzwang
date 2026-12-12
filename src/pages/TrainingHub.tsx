// Training: alle Übungsbereiche auf einen Blick.
import type { View } from '../App'
import { AreaTiles, useTrainingState, type Area } from '../components/AreaTiles'
import { Icon } from '../components/Icon'

const TARGET: Record<Area, View> = {
  fehler: { name: 'train' }, taktik: { name: 'puzzles' }, eroeffnung: { name: 'openings' }, endspiel: { name: 'lessons' }, brettblick: { name: 'vision' },
}

export function TrainingHub({ onOpen }: { onOpen: (v: View) => void }) {
  const state = useTrainingState()
  return (
    <div>
      <section className="page-head">
        <span className="eyebrow">Training</span>
        <h1 className="display-l">Such dir was aus.</h1>
        <p className="muted">Jeder Bereich hat seine Farbe. Mach so viel, wie du Lust hast.</p>
      </section>
      <AreaTiles state={state} onPick={(a) => onOpen(TARGET[a])} />
      <div className="tiles" style={{ marginTop: 'var(--space-5)' }}>
        <button className="tile" onClick={() => onOpen({ name: 'path' })}>
          <span className="tile-icon"><Icon name="level" /></span>
          <strong>Roter Faden</strong>
          <span className="muted">Dein Lernpfad in vier Kapiteln, mit Tests.</span>
        </button>
        <button className="tile" onClick={() => onOpen({ name: 'daily' })}>
          <span className="tile-icon"><Icon name="xp" /></span>
          <strong>Rätsel des Tages</strong>
          <span className="muted">Jeden Tag ein neues, für alle gleich.</span>
        </button>
        <button className="tile" onClick={() => onOpen({ name: 'sprint' })}>
          <span className="tile-icon"><Icon name="taktik" /></span>
          <strong>Puzzle-Sprint</strong>
          <span className="muted">3 Minuten, 3 Fehler. Die Puzzles werden mit jedem Treffer schwerer.</span>
        </button>
        <button className="tile" onClick={() => onOpen({ name: 'lessons' })}>
          <span className="tile-icon"><Icon name="tipp" /></span>
          <strong>Alle Lektionen</strong>
          <span className="muted">Blunder-Check, Taktikmotive, Mattbilder, Endspiele und Eröffnungsprinzipien.</span>
        </button>
        <button className="tile" onClick={() => onOpen({ name: 'play' })}>
          <span className="tile-icon"><Icon name="pfeil-vor" /></span>
          <strong>Gegen den Bot spielen</strong>
          <span className="muted">Langsame Partie mit Coach, der vor Patzern warnt.</span>
        </button>
        <button className="tile" onClick={() => onOpen({ name: 'home' })}>
          <span className="tile-icon"><Icon name="review" /></span>
          <strong>Partien analysieren</strong>
          <span className="muted">Deine chess.com-Partien importieren und Zug für Zug ansehen.</span>
        </button>
      </div>
    </div>
  )
}
