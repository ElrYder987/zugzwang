// Rang- und XP-Anzeige in der Navigation, dazu XP-Pop und Levelaufstieg als Belohnung.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getProgress, levelOf, rankOf, type Progress } from '../lib/progress'
import { Icon } from './Icon'

const fmt = (n: number) => n.toLocaleString('de-DE').replace(/\./g, ' ')

export function Rewards() {
  const [xp, setXp] = useState<number | null>(null)
  const [pops, setPops] = useState<{ id: number; amount: number }[]>([])
  const [levelUp, setLevelUp] = useState<number | null>(null)
  const last = useRef<number | null>(null)

  useEffect(() => {
    getProgress().then((p) => {
      last.current = p.xp
      setXp(p.xp)
    })
    const onProgress = (e: Event) => {
      const p = (e as CustomEvent<Progress>).detail
      const before = last.current
      last.current = p.xp
      setXp(p.xp)
      if (before === null || p.xp <= before) return
      const id = Date.now() + Math.random()
      setPops((list) => [...list, { id, amount: p.xp - before }])
      setTimeout(() => setPops((list) => list.filter((x) => x.id !== id)), 1900)
      const lvl = levelOf(p.xp).level
      if (lvl > levelOf(before).level) setLevelUp(lvl)
    }
    // XP von einem anderen Gerät: still übernehmen, ohne Pop und Levelaufstieg.
    const onCloud = () => { void getProgress().then((p) => { last.current = p.xp; setXp(p.xp) }) }
    window.addEventListener('zugzwang-progress', onProgress)
    window.addEventListener('zugzwang-cloud', onCloud)
    return () => { window.removeEventListener('zugzwang-progress', onProgress); window.removeEventListener('zugzwang-cloud', onCloud) }
  }, [])

  if (xp === null) return null
  const lvl = levelOf(xp)
  return (
    <>
      <div className="chips">
        <a className="zz-chip zz-chip--xp rank-chip" href="#/ranks" title={`Level ${lvl.level} · noch ${lvl.needed - lvl.into} XP bis ${rankOf(lvl.level + 1)}`}><Icon name="level" />{rankOf(lvl.level)}<span className="rank-mini" aria-hidden><i style={{ width: `${Math.max(4, (100 * lvl.into) / lvl.needed)}%` }} /></span></a>
        <a className="zz-chip zz-chip--xp" href="#/ranks" title="Erfahrungspunkte · so sammelst du XP"><Icon name="xp" />{fmt(xp)}</a>
      </div>
      {pops.map((p) => <div key={p.id} className="xp-toast">+{p.amount} XP</div>)}
      {levelUp !== null && <LevelUp level={levelUp} onClose={() => setLevelUp(null)} />}
    </>
  )
}

const CONFETTI = ['var(--area-taktik)', 'var(--area-fehler)', 'var(--area-eroeffnung)', 'var(--area-endspiel)', 'var(--area-brettblick)', 'var(--brass)']

function LevelUp({ level, onClose }: { level: number; onClose: () => void }) {
  const [bits] = useState(() =>
    Array.from({ length: 48 }, (_, i) => ({ left: Math.random() * 100, delay: Math.random() * 0.5, color: CONFETTI[i % CONFETTI.length], rot: Math.random() * 360 })),
  )
  return (
    createPortal(<div className="levelup" onClick={onClose} role="dialog" aria-label="Levelaufstieg">
      <div className="confetti">
        {bits.map((b, i) => <i key={i} style={{ left: `${b.left}%`, animationDelay: `${b.delay}s`, background: b.color, transform: `rotate(${b.rot}deg)` }} />)}
      </div>
      <div className="levelup-card">
        <span className="eyebrow">Neuer Rang</span>
        <div className="zz-level__badge">{level}</div>
        <div className="display-l">{rankOf(level)}</div>
        <p className="muted">Weiter so. Klick irgendwo, um weiterzumachen.</p>
        <a className="levelup-link" href="#/ranks">🪜 Alle Ränge ansehen</a>
      </div>
    </div>, document.body)
  )
}
