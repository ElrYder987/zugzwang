// Partien per PGN einfügen (Lichess, Turnier, Brett). Danach wie chess.com-Partien analysiert.
import { markSlips } from '../lib/openings'
import { useState } from 'react'
import { db } from '../lib/db'
import { analyzePending, type AnalyzeProgress } from '../lib/pipeline'
import { parsePastedPgn, type Side } from '../lib/pgnimport'

export function PgnPaste({ username, onProgress, onDone }: { username: string; onProgress: (p: AnalyzeProgress | null) => void; onDone: (msg: string) => void }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [side, setSide] = useState<Side>('auto')
  const [problems, setProblems] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  if (!open) return <button className="link" onClick={() => setOpen(true)}>Partie als PGN einfügen</button>

  const add = async () => {
    const r = parsePastedPgn(text, side, username)
    setProblems(r.problems)
    if (!r.games.length) return
    setBusy(true)
    const existing = new Set(await db.games.toCollection().primaryKeys())
    const fresh = r.games.filter((g) => !existing.has(g.id))
    await db.games.bulkPut(fresh)
    await markSlips(fresh).catch(() => 0)
    const n = await analyzePending(onProgress)
    onProgress(null)
    setBusy(false)
    setText('')
    if (!r.problems.length) setOpen(false)
    onDone(fresh.length ? `${fresh.length} Partie${fresh.length === 1 ? '' : 'n'} eingefügt, ${n} analysiert.` : 'Diese Partien sind schon da.')
  }

  return (
    <div className="pgn-paste">
      <label className="muted" htmlFor="pgn-text">PGN von Lichess, einem Turnier oder deiner Partie am Brett. Mehrere Partien gehen auch.</label>
      <textarea id="pgn-text" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={'[White "…"]\n[Black "…"]\n\n1. e4 e5 2. Sf3 …'} />
      <div className="row">
        <label className="toggle">Ich war
          <select value={side} onChange={(e) => setSide(e.target.value as Side)}>
            <option value="auto">automatisch (nach Name „{username || '?'}“)</option>
            <option value="white">Weiß</option>
            <option value="black">Schwarz</option>
          </select>
        </label>
        <button className="secondary" disabled={busy || !text.trim()} onClick={add}>{busy ? 'Analysiere …' : 'Einfügen und analysieren'}</button>
        <button className="link" onClick={() => { setOpen(false); setProblems([]) }}>Schließen</button>
      </div>
      {problems.length > 0 && <div className="feedback bad">{problems.map((p) => <p key={p}>{p}</p>)}</div>}
    </div>
  )
}
