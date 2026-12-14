// Schachbrett von Lichess (Chessground) mit Zugprüfung durch chess.js.
import { Chess, SQUARES } from 'chess.js'
import { Chessground } from '@lichess-org/chessground'
import type { Api } from '@lichess-org/chessground/api'
import type { DrawShape } from '@lichess-org/chessground/draw'
import type { Key } from '@lichess-org/chessground/types'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { playSound, soundForFen } from '../lib/sound'
import { getLook } from '../lib/theme'
import '@lichess-org/chessground/assets/chessground.base.css'
import '@lichess-org/chessground/assets/chessground.brown.css'
import '@lichess-org/chessground/assets/chessground.cburnett.css'

export interface Arrow {
  from: string
  to: string
  color: 'green' | 'red' | 'blue' | 'yellow'
}

interface BoardProps {
  fen: string
  orientation: 'white' | 'black'
  /** Darf der Nutzer ziehen? Dann wird onMove mit dem UCI-Zug aufgerufen. */
  interactive?: boolean
  onMove?: (uci: string) => void
  lastMove?: [string, string] | null
  arrows?: Arrow[]
  /** Kleines Symbol (z. B. "??") auf dem Zielfeld des letzten Zuges */
  badge?: { square: string; text: string; color: string } | null
  /** Klick auf ein Feld (für Brettblick-Übungen) */
  onSquare?: (square: string) => void
  /** Felder einfärben: Feld -> CSS-Klasse (z. B. "hl-good", "hl-bad", "hl-pick") */
  highlights?: Record<string, string>
  /** Figuren ausblenden (Blindschach-Übungen) */
  hidePieces?: boolean
  coordinates?: boolean
  /** Eigene Zugziele statt Schachregeln (z. B. Springer allein auf dem Brett) */
  customDests?: Map<string, string[]>
  /** Wessen Figuren bei customDests ziehen dürfen */
  customColor?: 'white' | 'black'
}

function legalDests(chess: Chess): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>()
  for (const sq of SQUARES) {
    const moves = chess.moves({ square: sq, verbose: true })
    if (moves.length) dests.set(sq, moves.map((m) => m.to))
  }
  return dests
}

const BRUSH: Record<Arrow['color'], string> = { green: 'green', red: 'red', blue: 'blue', yellow: 'yellow' }
// Farben wie die Chessground-Pinsel, damit Springerpfeile genauso aussehen wie die geraden Pfeile.
const BRUSH_COLOR: Record<Arrow['color'], string> = { green: '#15781B', red: '#882020', blue: '#003088', yellow: '#e68f00' }

/** Pinsel eines selbst gezeichneten Pfeils (Rechtsklick, mit Shift/Alt andere Farben) als Pfeilfarbe. */
function colorOfBrush(brush: string | undefined): Arrow['color'] {
  const b = (brush ?? 'green').toLowerCase()
  return b.includes('red') ? 'red' : b.includes('blue') ? 'blue' : b.includes('yellow') ? 'yellow' : 'green'
}

/** Springerzug? Dann zeichnen wir den Pfeil als L wie auf chess.com. */
export function isKnightArrow(a: Arrow): boolean {
  const df = Math.abs(a.from.charCodeAt(0) - a.to.charCodeAt(0))
  const dr = Math.abs(Number(a.from[1]) - Number(a.to[1]))
  return (df === 1 && dr === 2) || (df === 2 && dr === 1)
}

/** Punkte des L-Pfeils in Feldkoordinaten (0..8): Start, Knick, Ende. Erst der lange Schenkel. */
export function knightPath(a: Arrow, orientation: 'white' | 'black'): [number, number][] {
  const xy = (sq: string): [number, number] => {
    const f = sq.charCodeAt(0) - 97
    const r = Number(sq[1]) - 1
    return orientation === 'white' ? [f + 0.5, 7 - r + 0.5] : [7 - f + 0.5, r + 0.5]
  }
  const [x1, y1] = xy(a.from)
  const [x2, y2] = xy(a.to)
  const corner: [number, number] = Math.abs(x2 - x1) > Math.abs(y2 - y1) ? [x2, y1] : [x1, y2]
  // Ende etwas kürzen, damit die Spitze im Zielfeld sitzt wie bei Chessground
  const m = 20 / 64
  const end: [number, number] = [x2 - Math.sign(x2 - corner[0]) * m, y2 - Math.sign(y2 - corner[1]) * m]
  return [[x1, y1], corner, end]
}

function KnightArrows({ arrows, orientation }: { arrows: Arrow[]; orientation: 'white' | 'black' }) {
  if (!arrows.length) return null
  return (
    <svg className="knight-arrows" viewBox="0 0 8 8" aria-hidden="true">
      <defs>
        {(Object.keys(BRUSH_COLOR) as Arrow['color'][]).map((c) => (
          <marker key={c} id={`zz-kh-${c}`} orient="auto" overflow="visible" markerWidth="4" markerHeight="4" refX="2.05" refY="2">
            <path d="M0,0 V4 L3,2 Z" fill={BRUSH_COLOR[c]} />
          </marker>
        ))}
      </defs>
      {arrows.map((a, i) => {
        const pts = knightPath(a, orientation)
        return <polyline key={i} data-from={a.from} data-to={a.to} data-color={a.color} points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={BRUSH_COLOR[a.color]} strokeWidth={10 / 64} strokeLinejoin="round" strokeLinecap="round" markerEnd={`url(#zz-kh-${a.color})`} />
      })}
    </svg>
  )
}

/** Auswahl bei der Umwandlung wie auf chess.com: vier Figuren in der Spalte des Zielfelds. */
function PromoPicker({ dest, color, orientation, onPick }: { dest: string; color: 'w' | 'b'; orientation: 'white' | 'black'; onPick: (role: string | null) => void }) {
  const file = 'abcdefgh'.indexOf(dest[0])
  const col = orientation === 'white' ? file : 7 - file
  const atTop = (dest[1] === '8') === (orientation === 'white')
  const set = getLook().pieces
  const base = import.meta.env.BASE_URL
  const roles: [string, string, string][] = [['q', 'Q', 'Queen'], ['n', 'N', 'Knight'], ['r', 'R', 'Rook'], ['b', 'B', 'Bishop']]
  return (
    <div className="promo-veil" onPointerDown={(e) => { if (e.target === e.currentTarget) onPick(null) }}>
      {roles.map(([role, letter, name], i) => (
        <button key={role} className="promo-choice" aria-label={`Umwandeln in ${name}`} style={{ left: `${col * 12.5}%`, top: `${(atTop ? i : 7 - i) * 12.5}%` }} onClick={() => onPick(role)}>
          <img src={`${base}pieces/${set}/${color}${letter}.svg`} alt="" />
        </button>
      ))}
    </div>
  )
}

export function Board({ fen, orientation, interactive = false, onMove, lastMove, arrows = [], badge, onSquare, highlights, hidePieces, coordinates = true, customDests, customColor }: BoardProps) {
  const el = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)
  const onMoveRef = useRef(onMove)
  const onSquareRef = useRef(onSquare)

  const apply = useRef<() => void>(() => {})
  // Selbst gezeichnete Pfeile mit L-Form zeichnen wir selbst (eckig), Chessground bekommt nur die geraden.
  const [userKnight, setUserKnight] = useState<Arrow[]>([])
  const onDrawRef = useRef<(shapes: DrawShape[]) => void>(() => {})
  onDrawRef.current = (shapes) => {
    const isK = (sh: DrawShape) => !!sh.dest && isKnightArrow({ from: sh.orig, to: sh.dest, color: 'green' })
    const knights = shapes.filter(isK)
    if (!knights.length) return
    setUserKnight((list) => {
      let next = [...list]
      for (const k of knights) {
        const color = colorOfBrush(k.brush)
        const same = next.find((x) => x.from === k.orig && x.to === k.dest)
        next = next.filter((x) => !(x.from === k.orig && x.to === k.dest))
        // Gleicher Pfeil in gleicher Farbe nochmal: entfernen (wie Chessground), sonst hinzufügen oder umfärben
        if (!same || same.color !== color) next.push({ from: k.orig, to: k.dest!, color })
      }
      return next
    })
    api.current?.setShapes(shapes.filter((sh) => !isK(sh)))
  }
  // Neue Stellung: eigene Pfeile weg, wie bei Chessground nach einem Zug
  useEffect(() => { setUserKnight([]) }, [fen])
  // Umwandlung: Der Nutzer wählt die Figur selbst (wichtig für Unterverwandlungen in Puzzles und gegen Stalemate).
  const [promo, setPromo] = useState<{ orig: string; dest: string; color: 'w' | 'b' } | null>(null)
  useEffect(() => { setPromo(null) }, [fen])
  const choosePromo = (role: string | null) => {
    const p = promo
    setPromo(null)
    if (!p) return
    if (!role) return apply.current() // abgebrochen: Pawn zurück aufs Ausgangsfeld
    onMoveRef.current?.(`${p.orig}${p.dest}${role}`)
  }
  const update = () => {
    if (!api.current) return
    if (customDests) {
      api.current.set({
        fen,
        orientation,
        turnColor: customColor ?? 'white',
        lastMove: (lastMove ?? undefined) as Key[] | undefined,
        movable: {
          free: false,
          color: interactive ? customColor ?? 'white' : undefined,
          dests: customDests as Map<Key, Key[]>,
          showDests: true,
          events: { after: (orig, dest) => onMoveRef.current?.(`${orig}${dest}`) },
        },
        drawable: { enabled: true, autoShapes: arrows.filter((a) => !isKnightArrow(a)).map((a) => ({ orig: a.from as Key, dest: a.to as Key, brush: BRUSH[a.color] })) },
        highlight: { lastMove: true, check: false, custom: new Map(Object.entries(highlights ?? {})) as Map<Key, string> },
        events: { select: (key) => onSquareRef.current?.(key) },
      })
      return
    }
    // Trainingsstellungen ohne Könige (z. B. leeres Brett) sind für chess.js ungültig: dann nur anzeigen.
    let chess: Chess | null = null
    try { chess = new Chess(fen) } catch { chess = null }
    const turn = chess?.turn() === 'b' ? 'black' : 'white'
    const shapes: DrawShape[] = arrows.filter((a) => !isKnightArrow(a)).map((a) => ({ orig: a.from as Key, dest: a.to as Key, brush: BRUSH[a.color] }))
    if (badge) {
      shapes.push({
        orig: badge.square as Key,
        customSvg: {
          html: `<g transform="translate(64 0)"><circle cx="0" cy="0" r="22" fill="${badge.color}"/><text x="0" y="8" text-anchor="middle" font-size="22" font-weight="700" fill="#fff" font-family="sans-serif">${badge.text}</text></g>`,
        },
      })
    }
    api.current.set({
      fen,
      orientation,
      turnColor: turn,
      check: chess?.inCheck() ?? false,
      lastMove: (lastMove ?? undefined) as Key[] | undefined,
      movable: {
        free: false,
        color: interactive && chess ? turn : undefined,
        dests: interactive && chess ? legalDests(chess) : new Map(),
        showDests: true,
        events: {
          after: (orig, dest) => {
            const piece = chess?.get(orig as never)
            if (piece?.type === 'p' && (dest[1] === '8' || dest[1] === '1')) {
              setPromo({ orig, dest, color: piece.color })
              return
            }
            onMoveRef.current?.(`${orig}${dest}`)
          },
        },
      },
      drawable: { enabled: true, autoShapes: shapes },
      highlight: { lastMove: true, check: true, custom: new Map(Object.entries(highlights ?? {})) as Map<Key, string> },
      events: { select: (key) => onSquareRef.current?.(key) },
    })
  }

  // Neueste Props für Ereignisse und das erste Zeichnen bereitstellen (vor den anderen Effekten).
  useLayoutEffect(() => {
    onMoveRef.current = onMove
    onSquareRef.current = onSquare
    apply.current = update
  })

  // Zuggeräusch, wenn sich die Stellung um einen Zug ändert.
  const prevFen = useRef<string | null>(null)
  useEffect(() => {
    const snd = soundForFen(prevFen.current, fen)
    prevFen.current = fen
    if (!snd) return
    let check = false
    try { check = new Chess(fen).inCheck() } catch { /* ungültige Stellung */ }
    playSound(check ? 'check' : snd)
  }, [fen])

  // Falscher Zug irgendwo im Training: Brett kurz wackeln lassen.
  useEffect(() => {
    const onWrong = () => {
      const wrap = el.current?.parentElement
      if (!wrap) return
      wrap.classList.remove('shake')
      void wrap.offsetWidth
      wrap.classList.add('shake')
    }
    window.addEventListener('zugzwang-wrong', onWrong)
    return () => window.removeEventListener('zugzwang-wrong', onWrong)
  }, [])

  // Brett einmal anlegen und sofort mit dem aktuellen Stand füllen.
  useEffect(() => {
    if (!el.current) return
    api.current = Chessground(el.current, { coordinates, animation: { enabled: true, duration: 180 }, drawable: { onChange: (shapes) => onDrawRef.current(shapes) } })
    apply.current()
    // Chessground merkt sich die Brettmaße. Nach Layout-Änderungen (Schriften geladen, Seitenwechsel,
    // Raster passt sich an) neu messen, sonst sitzen Figuren und Markierungen neben den Feldern.
    const remeasure = () => api.current?.redrawAll()
    const raf = requestAnimationFrame(remeasure)
    const t = setTimeout(remeasure, 400)
    void document.fonts?.ready.then(remeasure)
    window.addEventListener('load', remeasure)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(t)
      window.removeEventListener('load', remeasure)
      api.current?.destroy()
      api.current = null
    }
  }, [])

  useEffect(() => { apply.current() }, [fen, orientation, interactive, lastMove, arrows, badge, highlights, customDests])

  return <div className={`board-wrap${hidePieces ? ' hide-pieces' : ''}${onSquare && !interactive ? ' pick-mode' : ''}`} data-fen={fen} onPointerDown={(e) => { if (e.button === 0 && userKnight.length) setUserKnight([]) }}><div ref={el} className="cg-board" /><KnightArrows arrows={[...arrows.filter(isKnightArrow), ...userKnight]} orientation={orientation} />{promo && <PromoPicker {...promo} orientation={orientation} onPick={choosePromo} />}</div>
}
