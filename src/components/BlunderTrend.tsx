// Fortschritt ohne Druck: grobe Fehler pro Partie je Woche. Niedriger ist besser.
import type { StoredGame } from '../lib/db'
import { blundersByWeek, blunderTrendText } from '../lib/week'

export function BlunderTrend({ games }: { games: StoredGame[] }) {
  // Bot-Partien zählen nicht: dort nimmt der Coach Patzer zurück
  const weeks = blundersByWeek(games.filter((g) => !g.id.startsWith('local-')), 8)
  const text = blunderTrendText(weeks)
  if (!text) return null
  // Leere Wochen vor der ersten Partie weglassen, aber mindestens vier Wochen zeigen
  const first = weeks.findIndex((w) => w.games > 0)
  const shown = weeks.slice(Math.min(first, weeks.length - 4))
  const max = Math.max(1, ...shown.map((w) => w.perGame ?? 0))
  return (
    <section className="panel btrend">
      <h2>Grobe Fehler pro Partie</h2>
      <p className="muted">{text} Weniger ist besser.</p>
      <div className="btrend__bars" role="img" aria-label={text} style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }}>
        {shown.map((w) => (
          <div key={w.label} className="btrend__col" title={w.games ? `${w.games} Partien` : 'Keine Partie'}>
            <span className="btrend__val">{w.perGame === null ? '' : w.perGame.toFixed(1).replace('.', ',')}</span>
            <span className={`btrend__bar ${w.perGame === null ? 'is-empty' : ''}`} style={{ height: `${w.perGame === null ? 0 : Math.max(4, (w.perGame / max) * 100)}%` }} />
            <span className="btrend__label">{w.label}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
