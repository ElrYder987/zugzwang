// News wie auf der Lichess-Startseite: Karten mit Bild, Datum und Titel, Klick öffnet das Original.
import { useEffect, useState } from 'react'
import { loadNews, newsDate, type NewsItem } from '../lib/news'

const FALLBACK_LABEL: Record<NewsItem['kind'], string> = { live: 'Turnier', broadcast: 'Turnier', blog: 'Blog' }

export function NewsStrip({ onGuess }: { onGuess?: (item: NewsItem) => void }) {
  const [items, setItems] = useState<NewsItem[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let alive = true
    loadNews().then((r) => {
      if (!alive) return
      setItems(r.items)
      setError(!!r.error)
    })
    return () => {
      alive = false
    }
  }, [])

  if (items === null) return null
  if (!items.length)
    return error ? (
      <section className="news">
        <h2 className="news-head">Aus der Schachwelt</h2>
        <p className="muted">Lichess ist gerade nicht erreichbar. Neuigkeiten erscheinen hier, sobald du online bist.</p>
      </section>
    ) : null

  return (
    <section className="news">
      <div className="news-headrow">
        <h2 className="news-head">Aus der Schachwelt</h2>
        <a className="link" href="https://lichess.org/broadcast" target="_blank" rel="noreferrer">Alle Übertragungen ↗</a>
      </div>
      <div className="news-strip">
        {items.map((i) => (
          <article key={i.id} className={`news-card news-k-${i.kind}`}>
            <a href={i.url} target="_blank" rel="noreferrer" className="news-link">
              <div className="news-img">
                {i.image ? <img src={i.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = "none" }} /> : <span className="news-emo">{FALLBACK_LABEL[i.kind]}</span>}
                {i.kind === 'live' && <span className="news-badge-live">LIVE</span>}
              </div>
              <div className="news-body">
                <span className="news-date">{i.kind === 'blog' ? 'Blog · ' : ''}{newsDate(i.date)}</span>
                <strong className="news-title">{i.title}</strong>
                {i.subtitle && <span className="news-sub">{i.subtitle}</span>}
              </div>
            </a>
            {i.roundId && onGuess && (
              <button className="news-guess" onClick={() => onGuess(i)}>Zug raten</button>
            )}
          </article>
        ))}
      </div>
      <p className="news-credit muted">Quelle: lichess.org</p>
    </section>
  )
}
