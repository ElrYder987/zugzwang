// Eröffnungstrainer: Repertoire lernen, wiederholen und mit den eigenen Partien abgleichen.
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { LineTrainer, type LineResult } from '../components/LineTrainer'
import { MiniBoard } from '../components/MiniBoard'
import { db } from '../lib/db'
import { findDeviation, getOpeningCards, gradeLine, LINES, openingName, type PreparedLine } from '../lib/openings'
import { addXp } from '../lib/progress'
import { isDue, type Card } from '../lib/srs'

export function Openings({ onlyDue, onFinished }: { onlyDue?: boolean; onFinished?: () => void }) {
  const [cards, setCards] = useState<Record<string, Card>>({})
  const [open, setOpen] = useState<{ line: PreparedLine; mode: 'learn' | 'drill' } | null>(null)
  const [queue, setQueue] = useState<PreparedLine[] | null>(null)
  const games = useLiveQuery(() => db.games.orderBy('endTime').reverse().limit(60).toArray(), [])
  useEffect(() => {
    getOpeningCards().then(setCards)
  }, [open, queue])

  const due = LINES.filter((l) => cards[l.id] && isDue(cards[l.id]))

  useEffect(() => {
    if (onlyDue && !queue && Object.keys(cards).length >= 0) setQueue(LINES.filter((l) => cards[l.id] && isDue(cards[l.id])).slice(0, 5))
  }, [onlyDue, cards]) // eslint-disable-line react-hooks/exhaustive-deps

  if (queue) {
    if (!queue.length) {
      return (
        <div className="panel center">
          <h2>Keine Eröffnungen fällig</h2>
          <p className="muted">Lerne eine neue Linie, dann kommt sie hier wieder.</p>
          <button className="primary" onClick={() => (onFinished ? onFinished() : setQueue(null))}>Weiter</button>
        </div>
      )
    }
    const [line, ...rest] = queue
    return <LineStudy key={line.id + rest.length} line={line} mode="drill" remaining={queue.length} onDone={() => (rest.length ? setQueue(rest) : onFinished ? onFinished() : setQueue(null))} onBack={() => (onFinished ? onFinished() : setQueue(null))} />
  }
  if (open) return <LineStudy line={open.line} mode={open.mode} onDone={() => setOpen(null)} onBack={() => setOpen(null)} />

  return (
    <div>
      <section className="panel hero">
        <div>
          <h1>Eröffnungen</h1>
          <p className="muted">Ein kleines Repertoire mit Ideen statt langer Theorie. Weiß: 1.e4 mit Italienisch oder 1.d4 mit dem London-System. Schwarz: 1...e5 oder Caro-Kann gegen 1.e4, 1...d5 gegen 1.d4. Lern zuerst eine Variante pro Farbe.</p>
        </div>
        <button className="primary big-btn" disabled={!due.length} onClick={() => setQueue(due)}>{due.length ? `${due.length} Linien wiederholen` : 'Heute nichts zu wiederholen'}</button>
      </section>
      <FromGames games={games ?? []} />
      {(['white', 'black'] as const).map((color) => (
        <section className="panel" key={color}>
          <h2>Mit {color === 'white' ? 'Weiß' : 'Schwarz'}</h2>
          {[...new Set(LINES.filter((l) => l.color === color).map((l) => l.group))].map((g) => (
            <div key={g}>
              <p className="muted" style={{ margin: '12px 0 6px' }}>{g}</p>
              <div className="tiles">
                {LINES.filter((l) => l.color === color && l.group === g).map((l) => {
                  const c = cards[l.id]
                  const status = !c ? '' : isDue(c) ? 'fällig' : `wieder am ${new Date(c.due).toLocaleDateString('de-DE')}`
                  return (
                    <div key={l.id} className={`tile opening-tile ${c && !isDue(c) ? 'done' : ''}`}>
                      <MiniBoard san={l.san.slice(0, 8)} flip={l.color === 'black'} />
                      {status && <span className="badge">{status}</span>}
                      <strong>{l.name}</strong>
                      <span className="muted">{l.san.slice(0, 6).join(' ')} …</span>
                      <div className="row">
                        {c ? (
                          <>
                            <button className="secondary" onClick={() => setOpen({ line: l, mode: 'drill' })}>Wiederholen</button>
                            <button className="link" onClick={() => setOpen({ line: l, mode: 'learn' })}>Nochmal ansehen</button>
                          </>
                        ) : (
                          <button className="secondary" onClick={() => setOpen({ line: l, mode: 'learn' })}>Lernen</button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

function FromGames({ games }: { games: { id: string; pgn: string; color: 'white' | 'black'; result: string; url: string; opponent: string; endTime: number }[] }) {
  const stats = useMemo(() => {
    const m = new Map<string, { name: string; color: string; n: number; w: number; d: number; l: number }>()
    for (const g of games) {
      const name = openingName(g.pgn) ?? 'Unbekannt'
      const k = `${g.color}|${name}`
      const s = m.get(k) ?? { name, color: g.color, n: 0, w: 0, d: 0, l: 0 }
      s.n++
      if (g.result === 'win') s.w++
      else if (g.result === 'draw') s.d++
      else s.l++
      m.set(k, s)
    }
    return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 10)
  }, [games])
  const deviations = useMemo(() => games.map((g) => ({ g, d: findDeviation(g.id, g.pgn, g.color) })).filter((x) => x.d).slice(0, 8), [games])
  if (!games.length) return null
  return (
    <section className="panel">
      <h2>Aus deinen Partien</h2>
      <div className="grid2">
        <div>
          <p className="muted">Deine häufigsten Eröffnungen (letzte {games.length} Partien)</p>
          <table className="games">
            <thead><tr><th>Eröffnung</th><th>Farbe</th><th>Partien</th><th>Punkte</th></tr></thead>
            <tbody>
              {stats.map((s) => (
                <tr key={s.color + s.name}>
                  <td>{s.name}</td>
                  <td>{s.color === 'white' ? 'Weiß' : 'Schwarz'}</td>
                  <td>{s.n}</td>
                  <td className={s.w + s.d / 2 >= s.n / 2 ? 'win' : 'loss'}>{Math.round((100 * (s.w + s.d / 2)) / s.n)} %</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <p className="muted">Wo deine Partien das Repertoire verlassen</p>
          {deviations.length ? (
            <ul className="devs">
              {deviations.map(({ g, d }) => (
                <li key={g.id}>
                  <a href={g.url} target="_blank" rel="noreferrer">{new Date(g.endTime * 1000).toLocaleDateString('de-DE')} gegen {g.opponent}</a>
                  <br />
                  <span className={d!.who === 'you' ? 'loss' : ''}>
                    Zug {Math.floor(d!.ply / 2) + 1}: {d!.who === 'you' ? `Du spieltest ${d!.played}, im Repertoire steht ${d!.expected.join(' oder ')}.` : `Gegner spielte ${d!.played}. Dafür hast du noch keine Linie.`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Keine Abweichungen gefunden.</p>
          )}
        </div>
      </div>
    </section>
  )
}

function LineStudy({ line, mode, onDone, onBack, remaining }: { line: PreparedLine; mode: 'learn' | 'drill'; onDone: () => void; onBack: () => void; remaining?: number }) {
  const [ply, setPly] = useState(0)
  const [result, setResult] = useState<LineResult | null>(null)
  const [reveal, setReveal] = useState(0)
  const [wrong, setWrong] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [m, setM] = useState(mode)
  const noteIdx = [...Array(ply).keys()].reverse().find((i) => line.notes[i])
  const finish = async (r: LineResult) => {
    setResult(r)
    if (m === 'drill') {
      await gradeLine(line.id, r.clean ? 'solved_first_try' : r.solved && r.mistakes <= 1 ? 'solved_after_retry' : 'failed')
      await addXp(r.clean ? 15 : 5)
    } else {
      await gradeLine(line.id, 'solved_after_retry')
      await addXp(10)
    }
  }
  return (
    <div className="train">
      <div className="train-board">
        <LineTrainer
          key={`${m}-${attempt}`}
          fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
          line={line.uci}
          color={line.color}
          guide={m === 'learn'}
          revealSignal={reveal}
          onProgress={(p) => {
            setPly(p)
            setWrong(null)
          }}
          onWrong={(_, __, p) => {
            setWrong(line.san[p])
            if (m === 'drill') setReveal((n) => n + 1)
          }}
          onResult={finish}
        />
      </div>
      <aside className="panel train-side">
        <button className="link" onClick={onBack}>← Eröffnungen</button>
        <p className="muted">{m === 'learn' ? 'Lernen: Der blaue Pfeil zeigt deinen Zug.' : 'Wiederholen: Spiel deine Züge aus dem Gedächtnis.'}{remaining ? ` · noch ${remaining}` : ''}</p>
        <h2>{line.name}</h2>
        <p className="moves-line">
          {line.san.slice(0, ply).map((s, i) => (
            <span key={i}>{i % 2 === 0 ? `${i / 2 + 1}.` : ''}{s} </span>
          ))}
        </p>
        {noteIdx !== undefined && <div className="feedback"><p><strong>{line.san[noteIdx]}:</strong> {line.notes[noteIdx]}</p></div>}
        {wrong && !result && <div className="feedback bad"><p>Im Repertoire steht {wrong} (grüner Pfeil).</p></div>}
        {result && (
          <div className={`feedback ${result.clean ? 'good' : ''}`}>
            <p>{result.clean ? 'Fehlerfrei durchgespielt!' : `Geschafft mit ${result.mistakes} Fehler${result.mistakes === 1 ? '' : 'n'}. Die Linie kommt bald wieder.`}</p>
            <div className="row">
              {m === 'learn' && <button className="primary" onClick={() => { setM('drill'); setResult(null); setPly(0); setAttempt((a) => a + 1) }}>Jetzt abfragen</button>}
              <button className={m === 'learn' ? 'secondary' : 'primary'} onClick={onDone}>Weiter</button>
            </div>
          </div>
        )}
      </aside>
    </div>
  )
}
