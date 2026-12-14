import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Dashboard } from './pages/Dashboard'
import { Icon, type IconName } from './components/Icon'
import { Rewards } from './components/Rewards'
import { SyncStatus } from './components/SyncStatus'
import { TrainingHub } from './pages/TrainingHub'
import { Lessons } from './pages/Lessons'
import { Look } from './pages/Look'
import { Openings } from './pages/Openings'
import { PlayBot } from './pages/PlayBot'
import { DailyPuzzle, Sprint } from './pages/Sprint'
import { Path } from './pages/Path'
import { Stats } from './pages/Stats'
import { OwnGames } from './pages/OwnGames'
import { GuessMove } from './pages/GuessMove'
import { Cycles } from './pages/Cycles'
import { Puzzles } from './pages/Puzzles'
import { Ranks } from './pages/Ranks'
import { Review } from './pages/Review'
import { Today } from './pages/Today'
import { AnalysisBoard } from './pages/AnalysisBoard'
import { Train } from './pages/Train'
import { Warmup } from './pages/Warmup'
import type { MistakeKind } from './lib/analyze'
import { Vision } from './pages/Vision'

export type View =
  | { name: 'today' }
  | { name: 'home' }
  | { name: 'review'; gameId: string; ply?: number }
  | { name: 'train'; kind?: MistakeKind }
  | { name: 'puzzles' }
  | { name: 'lessons' }
  | { name: 'openings' }
  | { name: 'vision' }
  | { name: 'play' }
  | { name: 'look' }
  | { name: 'training' }
  | { name: 'sprint' }
  | { name: 'daily' }
  | { name: 'path' }
  | { name: 'stats' }
  | { name: 'mine' }
  | { name: 'guess'; roundId?: string }
  | { name: 'cycles' }
  | { name: 'ranks' }
  | { name: 'board'; fen?: string }
  | { name: 'warmup' }

// Alle Seiten, die über die Adresse erreichbar sind.
const PAGES: View['name'][] = ['today', 'home', 'train', 'puzzles', 'lessons', 'openings', 'vision', 'play', 'look', 'training', 'sprint', 'daily', 'path', 'stats', 'mine', 'guess', 'cycles', 'ranks', 'board', 'warmup']

// Vier Bereiche in der Navigation; Training bündelt Taktik, Lektionen, Brettblick, Fehler und Spielen.
const NAV: { name: View['name']; label: string; icon: IconName; covers: View['name'][] }[] = [
  { name: 'today', label: 'Übersicht', icon: 'uebersicht', covers: ['today'] },
  { name: 'training', label: 'Training', icon: 'training', covers: ['training', 'puzzles', 'lessons', 'vision', 'train', 'play', 'sprint', 'daily', 'path', 'guess', 'cycles', 'warmup'] },
  { name: 'openings', label: 'Eröffnungen', icon: 'eroeffnung', covers: ['openings'] },
  { name: 'home', label: 'Partien', icon: 'review', covers: ['home', 'review', 'stats', 'mine', 'board'] },
]

// Bereichsfarbe als Akzent innerhalb eines Bereichs.
const AREA_OF: Partial<Record<View['name'], string>> = {
  train: 'fehler', puzzles: 'taktik', openings: 'eroeffnung', lessons: 'endspiel', vision: 'brettblick', play: 'taktik', sprint: 'taktik', daily: 'taktik', home: 'fehler', review: 'fehler', stats: 'fehler', mine: 'fehler', board: 'fehler', guess: 'taktik', cycles: 'taktik', warmup: 'taktik',
}

/** Seiten, die nur Stand anzeigen und sich gefahrlos neu laden lassen, wenn Daten von einem anderen Gerät kommen. */
const OVERVIEW: View['name'][] = ['today', 'home', 'training', 'path', 'stats', 'mine', 'ranks', 'lessons', 'openings', 'look']

function parseHash(): View {
  const [name, ...rest] = location.hash.replace(/^#\/?/, '').split('/')
  if (name === 'review' && rest[0]) return { name: 'review', gameId: decodeURIComponent(rest[0]), ply: rest[1] ? Number(rest[1]) : undefined }
  if (name === 'guess' && rest[0]) return { name: 'guess', roundId: decodeURIComponent(rest[0]) }
  if (name === 'train' && rest[0] === 'bestrafen') return { name: 'train', kind: 'missed_punish' }
  if (name === 'board' && rest[0]) return { name: 'board', fen: decodeURIComponent(rest[0]) }
  if (PAGES.includes(name as View['name'])) return { name } as View
  return { name: 'today' }
}

function toHash(v: View): string {
  if (v.name === 'review') return `#/review/${encodeURIComponent(v.gameId)}${v.ply !== undefined ? `/${v.ply}` : ''}`
  if (v.name === 'guess' && v.roundId) return `#/guess/${encodeURIComponent(v.roundId)}`
  if (v.name === 'train' && v.kind === 'missed_punish') return '#/train/bestrafen'
  if (v.name === 'board' && v.fen) return `#/board/${encodeURIComponent(v.fen)}`
  return `#/${v.name}`
}

export default function App() {
  const [view, setViewState] = useState<View>(parseHash)
  // Erneuter Klick auf denselben Menüpunkt setzt die Seite zurück (z. B. aus einer Lektion zur Übersicht).
  const [navCount, setNavCount] = useState(0)
  // Seitenwechsel landet in der Browser-Historie, damit "Zurück" funktioniert.
  const setView = (v: View) => {
    if (toHash(v) !== location.hash) location.hash = toHash(v)
    setViewState(v)
    setNavCount((c) => c + 1)
  }
  useEffect(() => {
    const onHash = () => setViewState(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [view.name])
  // Neuer Stand von einem anderen Gerät: Übersichtsseiten neu laden. Laufende Übungen nicht unterbrechen,
  // sie lesen den neuen Stand beim nächsten Seitenwechsel.
  const viewRef = useRef(view.name)
  useEffect(() => { viewRef.current = view.name }, [view.name])
  useEffect(() => {
    const onCloud = () => { if (OVERVIEW.includes(viewRef.current)) setNavCount((c) => c + 1) }
    window.addEventListener('zugzwang-cloud', onCloud)
    return () => window.removeEventListener('zugzwang-cloud', onCloud)
  }, [])

  // Gleitende Markierung unter dem aktiven Menüpunkt.
  const navRef = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const place = () => {
      const active = nav.querySelector<HTMLElement>('button.active')
      nav.classList.toggle('has-ind', !!active)
      if (!active) { nav.style.setProperty('--ind-w', '0px'); return }
      nav.style.setProperty('--ind-x', `${active.offsetLeft}px`)
      nav.style.setProperty('--ind-w', `${active.offsetWidth}px`)
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(nav)
    return () => ro.disconnect()
  }, [view.name])

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => setView({ name: 'today' })}>
          <img src={`${import.meta.env.BASE_URL}mark-nacht.svg`} alt="" />
          zugzwang
        </button>
        <nav ref={navRef}>
          {NAV.map((n) => (
            <button key={n.name} className={n.covers.includes(view.name) ? 'active' : ''} onClick={() => setView({ name: n.name } as View)}>
              <Icon name={n.icon} />
              <span className="nav-label">{n.label}</span>
            </button>
          ))}
        </nav>
        <SyncStatus />
        <Rewards />
        <button className={`gear ${view.name === 'look' ? 'active' : ''}`} title="Einstellungen und Geräte-Sync" aria-label="Einstellungen und Geräte-Sync" onClick={() => setView({ name: 'look' })}>
          <Icon name="einstellungen" />
        </button>
      </header>
      <main key={`${toHash(view)}-${navCount}`} data-area={AREA_OF[view.name] ?? undefined}>
        {view.name === 'today' && <Today onOpen={setView} />}
        {view.name === 'home' && <Dashboard onOpen={setView} />}
        {view.name === 'review' && <Review gameId={view.gameId} initialPly={view.ply} onBack={() => setView({ name: 'home' })} />}
        {view.name === 'train' && <Train key={view.kind ?? 'alle'} onOpen={setView} kind={view.kind} />}
        {view.name === 'puzzles' && <Puzzles onOpen={setView} />}
        {view.name === 'sprint' && <Sprint onBack={() => setView({ name: 'puzzles' })} />}
        {view.name === 'daily' && <DailyPuzzle />}
        {view.name === 'path' && <Path />}
        {view.name === 'stats' && <Stats onOpen={setView} />}
        {view.name === 'mine' && <OwnGames onOpen={setView} />}
        {view.name === 'cycles' && <Cycles />}
        {view.name === 'guess' && <GuessMove key={view.roundId ?? ''} roundId={view.roundId} />}
        {view.name === 'lessons' && <Lessons />}
        {view.name === 'openings' && <Openings />}
        {view.name === 'vision' && <Vision />}
        {view.name === 'play' && <PlayBot onOpen={setView} />}
        {view.name === 'look' && <Look />}
        {view.name === 'training' && <TrainingHub onOpen={setView} />}
        {view.name === 'ranks' && <Ranks />}
        {view.name === 'board' && <AnalysisBoard initialFen={view.fen} />}
        {view.name === 'warmup' && <Warmup onOpen={setView} />}
      </main>
    </div>
  )
}
