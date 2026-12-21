// Eröffnungstrainer: Repertoire lernen, wiederholen und mit den eigenen Partien abgleichen.
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { LineTrainer, type LineResult } from '../components/LineTrainer'
import { Board } from '../components/Board'
import { MiniBoard } from '../components/MiniBoard'
import { sanShow } from '../lib/explain'
import { db } from '../lib/db'
import { findDeviation, getOpeningCards, otherBookLine, getSlips, gradeLine, LINES, type Slip, type PreparedLine } from '../lib/openings'
import { addXp } from '../lib/progress'
import { isDue, type Card } from '../lib/srs'

export function Openings({ onlyDue, onFinished, onAbort }: { onlyDue?: boolean; onFinished?: () => void; onAbort?: () => void }) {
  const [cards, setCards] = useState<Record<string, Card>>({})
  const [slips, setSlips] = useState<Record<string, Slip>>({})
  const [open, setOpen] = useState<{ line: PreparedLine; mode: 'learn' | 'drill' } | null>(null)
  const [queue, setQueue] = useState<PreparedLine[] | null>(null)
  const games = useLiveQuery(() => db.games.orderBy('endTime').reverse().limit(60).toArray(), [])
  useEffect(() => {
    getOpeningCards().then(setCards)
    getSlips().then(setSlips)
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
    return <LineStudy key={line.id + rest.length} line={line} slip={slips[line.id]} mode="drill" remaining={queue.length} onDone={() => (rest.length ? setQueue(rest) : onFinished ? onFinished() : setQueue(null))} onBack={() => (onAbort ? onAbort() : onFinished ? onFinished() : setQueue(null))} />
  }
  if (open) return <LineStudy line={open.line} slip={slips[open.line.id]} mode={open.mode} onDone={() => setOpen(null)} onBack={() => setOpen(null)} />

  return <Overview cards={cards} slips={slips} due={due} games={games ?? []} onOpen={(line, mode) => setOpen({ line, mode })} onDue={() => setQueue(due)} />
}

type Games = { id: string; pgn: string; color: 'white' | 'black'; result: string; url: string; opponent: string; endTime: number }[]

function Overview({ cards, slips, due, games, onOpen, onDue }: { cards: Record<string, Card>; slips: Record<string, Slip>; due: PreparedLine[]; games: Games; onOpen: (l: PreparedLine, m: 'learn' | 'drill') => void; onDue: () => void }) {
  const [color, setColor] = useState<'white' | 'black'>('white')
  const [pick, setPick] = useState<string | null>(null)
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  const lines = LINES.filter((l) => l.color === color)
  const sel = lines.find((l) => l.id === pick) ?? lines.find((l) => slips[l.id] && cards[l.id] && isDue(cards[l.id])) ?? lines.find((l) => cards[l.id] && isDue(cards[l.id])) ?? lines.find((l) => !cards[l.id]) ?? lines[0]
  const rank = (g: string) => (/e4/.test(g) ? 0 : /d4/.test(g) ? 1 : 2)
  const groups = [...new Set(lines.map((l) => l.group))].sort((a, b) => rank(a) - rank(b))
  const shownGroup = openGroup ?? sel.group
  const learned = lines.filter((l) => cards[l.id]).length
  const c = cards[sel.id]
  const selDue = c && isDue(c)
  const idea = Object.entries(sel.notes).sort((a, b) => Number(b[0]) - Number(a[0]))[0]?.[1]
  const switchColor = (col: 'white' | 'black') => { setColor(col); setPick(null); setOpenGroup(null) }
  const status = (l: PreparedLine) => {
    const k = cards[l.id]
    if (!k) return null
    return isDue(k) ? <em className="op-due">{slips[l.id] ? 'abgewichen' : 'fällig'}</em> : <em className="og-ok">✓</em>
  }

  return (
    <div className="train train--preview">
      <div className="train-board">
        <Board fen={sel.fens[sel.fens.length - 1]} orientation={color} />
      </div>
      <aside className="panel train-side og-side">
        <h1 className="og-title">Eröffnungen</h1>
        <div className="og-tabs" role="tablist">
          {(['white', 'black'] as const).map((col) => (
            <button key={col} role="tab" aria-selected={color === col} className={color === col ? 'on' : ''} onClick={() => switchColor(col)}>
              Mit {col === 'white' ? 'Weiß' : 'Schwarz'} <small>{LINES.filter((l) => l.color === col && cards[l.id]).length}/{LINES.filter((l) => l.color === col).length}</small>
            </button>
          ))}
        </div>
        <div className="og-body">
          {due.length > 0 && (
            <div className="op-due-bar">
              <span><b>{due.length}</b> {due.length === 1 ? 'Linie' : 'Linien'} zum Wiederholen</span>
              <button className="link" onClick={onDue}>Alle wiederholen</button>
            </div>
          )}
          <div className="og-current">
            <small>{sel.group}</small>
            <b>{sel.name}</b>
            <p className="op-moves">{sel.san.map((m, i) => `${i % 2 === 0 ? `${i / 2 + 1}.` : ''}${sanShow(m)}`).join(' ')}</p>
            {slips[sel.id] && <SlipNote slip={slips[sel.id]} />}
            {idea && <p className="op-idea">{idea}</p>}
            <small>{!c ? `${sel.san.length} Halbzüge, etwa 3 Minuten` : selDue ? 'Heute fällig' : `Gelernt · wieder am ${new Date(c.due).toLocaleDateString('de-DE')}`}</small>
          </div>
          {!c ? (
            <button className="primary big-btn og-go" onClick={() => onOpen(sel, 'learn')}>Lernen</button>
          ) : selDue ? (
            <>
              <button className="primary big-btn og-go" onClick={() => onOpen(sel, 'drill')}>Wiederholen</button>
              <button className="link og-relearn" onClick={() => onOpen(sel, 'learn')}>Weißt du nicht mehr? Erst nochmal ansehen</button>
            </>
          ) : (
            <div className="row">
              <button className="secondary og-go" onClick={() => onOpen(sel, 'drill')}>Abfragen</button>
              <button className="link" onClick={() => onOpen(sel, 'learn')}>Nochmal ansehen</button>
            </div>
          )}
          <p className="muted og-tip">{learned === 0 ? `Lern zuerst eine Linie mit ${color === 'white' ? 'Weiß' : 'Schwarz'}. Jede Linie kommt danach zum Wiederholen zurück, bis sie sitzt.` : `${learned} von ${lines.length} Linien gelernt.`}</p>
          <div className="op-groups">
            {groups.map((g) => {
              const gl = lines.filter((l) => l.group === g)
              const open = g === shownGroup
              return (
                <div key={g} className={`op-group ${open ? 'open' : ''}`}>
                  <button className="op-group-head" aria-expanded={open} onClick={() => setOpenGroup(open ? '' : g)}>
                    <span>{g}</span>
                    <small>{gl.filter((l) => cards[l.id]).length}/{gl.length}</small>
                    <i aria-hidden>›</i>
                  </button>
                  {open && (
                    <ol className="og-list">
                      {gl.map((l) => (
                        <li key={l.id}>
                          <button className={`og-row ${l.id === sel.id ? 'on' : ''}`} onClick={() => setPick(l.id)}>
                            <MiniBoard san={l.san} flip={color === 'black'} />
                            <span>
                              <b>{l.name}</b>
                              <small>{l.san.slice(0, 4).map(sanShow).join(' ')} …</small>
                            </span>
                            {status(l)}
                          </button>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )
            })}
          </div>
          <FromGames games={games} onPick={(name) => { const l = LINES.find((x) => x.name === name); if (l) { setColor(l.color); setPick(l.id); setOpenGroup(null) } }} />
        </div>
      </aside>
    </div>
  )
}

function FromGames({ games, onPick }: { games: Games; onPick: (lineName: string) => void }) {
  const deviations = useMemo(() => games.map((g) => ({ g, d: findDeviation(g.id, g.pgn, g.color) })).filter((x) => x.d).slice(0, 3), [games])
  if (!deviations.length) return null
  return (
    <div className="op-fromgames">
      <h3 className="og-sub">Aus deinen Partien</h3>
      {deviations.map(({ g, d }) => (
        <button key={g.id} className="op-dev" onClick={() => onPick(d!.lineName)}>
          <b>Zug {Math.floor(d!.ply / 2) + 1} gegen {g.opponent}</b>
          <small>{d!.who === 'you' ? `Du spieltest ${sanShow(d!.played)}, im Repertoire steht ${d!.expected.map(sanShow).join(' oder ')}.` : `Gegner spielte ${sanShow(d!.played)}. Dafür hast du noch keine Linie.`}</small>
        </button>
      ))}
    </div>
  )
}

function LineStudy({ line, slip, mode, onDone, onBack, remaining }: { line: PreparedLine; slip?: Slip; mode: 'learn' | 'drill'; onDone: () => void; onBack: () => void; remaining?: number }) {
  const [ply, setPly] = useState(0)
  const [result, setResult] = useState<LineResult | null>(null)
  const [reveal, setReveal] = useState(0)
  const [wrong, setWrong] = useState<string | null>(null)
  const [other, setOther] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [m, setM] = useState(mode)
  // In der Abfrage zur Erklärung gewechselt: zählt als vergessen, danach wird nicht nochmal bewertet
  const [peeked, setPeeked] = useState(false)
  const noteIdx = [...Array(ply).keys()].reverse().find((i) => line.notes[i])
  const finish = async (r: LineResult) => {
    setResult(r)
    if (peeked) {
      await addXp(m === 'drill' ? 5 : 3)
    } else if (m === 'drill') {
      await gradeLine(line.id, r.clean ? 'solved_first_try' : r.solved && r.mistakes <= 1 ? 'solved_after_retry' : 'failed')
      await addXp(r.clean ? 15 : 5)
    } else {
      await gradeLine(line.id, 'solved_after_retry')
      await addXp(10)
    }
  }
  const restart = (next: 'learn' | 'drill') => { setM(next); setResult(null); setPly(0); setWrong(null); setAttempt((a) => a + 1) }
  const showExplanation = async () => {
    if (!peeked) {
      setPeeked(true)
      await gradeLine(line.id, 'failed')
    }
    restart('learn')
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
          onWrong={(uci, __, p, fen) => {
            setWrong(sanShow(line.san[p]))
            setOther(otherBookLine(fen, uci, line.id))
            if (m === 'drill') setReveal((n) => n + 1)
          }}
          onResult={finish}
        />
      </div>
      <aside className="panel train-side og-side">
        <button className="link sp-back" onClick={onBack}>← Eröffnungen</button>
        <div className={`tomove tomove--${line.color}`}>
          <img src={`${import.meta.env.BASE_URL}pieces/celtic/${line.color === 'white' ? 'wN' : 'bN'}.svg`} alt="" />
          <span><b>{line.name}</b><small>{m === 'learn' ? 'Lernen: Der blaue Pfeil zeigt deinen Zug' : 'Abfragen: Spiel deine Züge aus dem Gedächtnis'}{remaining ? ` · noch ${remaining}` : ''}</small></span>
        </div>
        {slip && <SlipNote slip={slip} />}
        <div className="og-progress"><span><b>{Math.min(ply, line.san.length)}</b> von {line.san.length} Halbzügen</span><span className="og-bar"><i style={{ width: `${(100 * Math.min(ply, line.san.length)) / line.san.length}%` }} /></span></div>
        <p className="moves-line">
          {line.san.slice(0, ply).map((s, i) => (
            <span key={i}>{i % 2 === 0 ? `${i / 2 + 1}.` : ''}{sanShow(s)} </span>
          ))}
        </p>
        {m === 'drill' && !result && (
          <button className="link og-relearn" onClick={showExplanation}>Weiß nicht mehr: Erklärung nochmal ansehen</button>
        )}
        {noteIdx !== undefined && <div className="feedback"><p><strong>{sanShow(line.san[noteIdx])}:</strong> {line.notes[noteIdx]}</p></div>}
        {wrong && !result && <div className="feedback bad"><p>{other ? <>Dein Zug ist auch Theorie ({other}), aber in dieser Linie steht {wrong}</> : <>Im Repertoire steht {wrong}</>} ({m === 'learn' ? 'blauer' : 'grüner'} Pfeil).</p></div>}
        {result && (
          <div className={`feedback ${result.clean ? 'good' : ''}`}>
            <p>{m === 'learn' ? (peeked ? 'Linie nochmal angesehen. Spiel sie jetzt aus dem Gedächtnis, solange sie frisch ist. Sie kommt bald wieder dran.' : 'Linie angesehen. Jetzt aus dem Gedächtnis spielen?') : result.clean ? 'Fehlerfrei durchgespielt!' : `Geschafft mit ${result.mistakes} Fehler${result.mistakes === 1 ? '' : 'n'}. Die Linie kommt bald wieder.`}</p>
            <div className="row">
              {m === 'learn' && <button className="primary" onClick={() => restart('drill')}>Jetzt abfragen</button>}
              <button className={m === 'learn' ? 'secondary' : 'primary'} onClick={onDone}>Weiter</button>
            </div>
          </div>
        )}
      </aside>
    </div>
  )
}

/** Abweichung aus einer echten Partie: „In deiner Partie: 4.O-O statt 4.c3“. */
function SlipNote({ slip }: { slip: Slip }) {
  const no = Math.floor(slip.ply / 2) + 1
  const pre = slip.ply % 2 === 0 ? `${no}.` : `${no}...`
  return (
    <p className="op-slip">
      In deiner Partie vom {new Date(slip.at * 1000).toLocaleDateString('de-DE')}: <b>{pre}{sanShow(slip.played)}</b> statt <b>{pre}{sanShow(slip.expected)}</b>
    </p>
  )
}
