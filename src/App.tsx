import { useEffect, useState } from 'react'
import { Dashboard } from './pages/Dashboard'
import { Lessons } from './pages/Lessons'
import { Look } from './pages/Look'
import { Openings } from './pages/Openings'
import { PlayBot } from './pages/PlayBot'
import { Puzzles } from './pages/Puzzles'
import { Review } from './pages/Review'
import { Today } from './pages/Today'
import { Train } from './pages/Train'
import { Vision } from './pages/Vision'

export type View =
  | { name: 'today' }
  | { name: 'home' }
  | { name: 'review'; gameId: string; ply?: number }
  | { name: 'train' }
  | { name: 'puzzles' }
  | { name: 'lessons' }
  | { name: 'openings' }
  | { name: 'vision' }
  | { name: 'play' }
  | { name: 'look' }

const NAV: { name: View['name']; label: string }[] = [
  { name: 'today', label: 'Heute' },
  { name: 'puzzles', label: 'Taktik' },
  { name: 'lessons', label: 'Lektionen' },
  { name: 'openings', label: 'Eröffnungen' },
  { name: 'vision', label: 'Brettblick' },
  { name: 'play', label: 'Spielen' },
  { name: 'home', label: 'Partien' },
  { name: 'train', label: 'Fehler' },
]

function parseHash(): View {
  const [name, ...rest] = location.hash.replace(/^#\/?/, '').split('/')
  if (name === 'review' && rest[0]) return { name: 'review', gameId: decodeURIComponent(rest[0]), ply: rest[1] ? Number(rest[1]) : undefined }
  if (NAV.some((n) => n.name === name) || name === 'look') return { name } as View
  return { name: 'today' }
}

function toHash(v: View): string {
  if (v.name === 'review') return `#/review/${encodeURIComponent(v.gameId)}${v.ply !== undefined ? `/${v.ply}` : ''}`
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

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => setView({ name: 'today' })}>♞ Zugzwang</button>
        <nav>
          {NAV.map((n) => (
            <button key={n.name} className={view.name === n.name ? 'active' : ''} onClick={() => setView({ name: n.name } as View)}>{n.label}</button>
          ))}
          <button className={`gear ${view.name === 'look' ? 'active' : ''}`} title="Brett und Figuren" aria-label="Brett und Figuren" onClick={() => setView({ name: 'look' })}>⚙</button>
        </nav>
      </header>
      <main key={`${toHash(view)}-${navCount}`}>
        {view.name === 'today' && <Today onOpen={setView} />}
        {view.name === 'home' && <Dashboard onOpen={setView} />}
        {view.name === 'review' && <Review gameId={view.gameId} initialPly={view.ply} onBack={() => setView({ name: 'home' })} />}
        {view.name === 'train' && <Train onOpen={setView} />}
        {view.name === 'puzzles' && <Puzzles />}
        {view.name === 'lessons' && <Lessons />}
        {view.name === 'openings' && <Openings />}
        {view.name === 'vision' && <Vision />}
        {view.name === 'play' && <PlayBot onOpen={setView} />}
        {view.name === 'look' && <Look />}
      </main>
    </div>
  )
}
