import { useState } from 'react'
import { Dashboard } from './pages/Dashboard'
import { Review } from './pages/Review'
import { Train } from './pages/Train'

export type View = { name: 'home' } | { name: 'review'; gameId: string; ply?: number } | { name: 'train' }

export default function App() {
  const [view, setView] = useState<View>({ name: 'home' })
  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => setView({ name: 'home' })}>♞ Zugzwang</button>
        <nav>
          <button className={view.name === 'home' ? 'active' : ''} onClick={() => setView({ name: 'home' })}>Übersicht</button>
          <button className={view.name === 'train' ? 'active' : ''} onClick={() => setView({ name: 'train' })}>Training</button>
        </nav>
      </header>
      <main>
        {view.name === 'home' && <Dashboard onOpen={setView} />}
        {view.name === 'review' && <Review gameId={view.gameId} initialPly={view.ply} onBack={() => setView({ name: 'home' })} />}
        {view.name === 'train' && <Train onOpen={setView} />}
      </main>
    </div>
  )
}
