// Wochenrückblick kompakt für „Heute“: sonntags und montags, mit einem Fokus für die nächste Woche.
// Bewusst ohne Serien oder Belohnung: zwei Zahlen, ein Satz, ein Weg zum Üben.
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { View } from '../App'
import { db, setSetting } from '../lib/db'
import { focusFollowUp, weekFocus, weekRange, weekReview } from '../lib/week'

/** Kalenderwoche als Schlüssel, damit „Ausblenden“ nur für diese Woche gilt. */
export function weekKey(d = new Date()): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const y = t.getUTCFullYear()
  const w = Math.ceil(((+t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)
  return `${y}-W${w}`
}

export function WeekCard({ days, onOpen, force }: { days: Record<string, number>; onOpen: (v: View) => void; force?: boolean }) {
  const data = useLiveQuery(async () => {
    const [games, cards, hidden] = await Promise.all([db.games.toArray(), db.cards.toArray(), db.settings.get('weekCardHidden')])
    return { games, cards, hidden: hidden?.value }
  }, [])
  const [closed, setClosed] = useState(false)
  const wd = new Date().getDay()
  if (!data || closed || (!force && wd !== 0 && wd !== 1) || data.hidden === weekKey()) return null
  const review = weekReview(data.games, days)
  if (!review.now.games && !review.before.games) return null
  const focus = weekFocus(data.games, data.cards)
  // Hat der Fokus der Vorwoche gewirkt? Die Zeile steht direkt unter der Partienbilanz.
  const follow = focusFollowUp(data.games, data.cards)
  const lines = follow ? [review.lines[0], follow.text, ...review.lines.slice(1)].slice(0, 4) : review.lines.slice(0, 3)
  const hide = () => { setClosed(true); void setSetting('weekCardHidden', weekKey()) }
  return (
    <section className="panel home-week">
      <span className="eyebrow">Deine Woche · {weekRange()}</span>
      <ul className="tips">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
      {focus && (
        <div className="og-current week-focus">
          <small>Fokus für die nächste Woche · {Math.round(focus.share * 100)} % deiner letzten Fehler</small>
          <b>{focus.text}</b>
          <button className="link" onClick={() => onOpen(focus.view)}>{focus.label} →</button>
        </div>
      )}
      <button className="link home-week__hide" onClick={hide}>Ausblenden</button>
    </section>
  )
}
