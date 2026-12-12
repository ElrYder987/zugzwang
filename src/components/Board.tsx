// Schachbrett von Lichess (Chessground) mit Zugprüfung durch chess.js.
import { Chess, SQUARES } from 'chess.js'
import { Chessground } from '@lichess-org/chessground'
import type { Api } from '@lichess-org/chessground/api'
import type { DrawShape } from '@lichess-org/chessground/draw'
import type { Key } from '@lichess-org/chessground/types'
import { useEffect, useLayoutEffect, useRef } from 'react'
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

export function Board({ fen, orientation, interactive = false, onMove, lastMove, arrows = [], badge }: BoardProps) {
  const el = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)
  const onMoveRef = useRef(onMove)

  const apply = useRef<() => void>(() => {})
  const update = () => {
    if (!api.current) return
    const chess = new Chess(fen)
    const turn = chess.turn() === 'w' ? 'white' : 'black'
    const shapes: DrawShape[] = arrows.map((a) => ({ orig: a.from as Key, dest: a.to as Key, brush: BRUSH[a.color] }))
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
      check: chess.inCheck(),
      lastMove: (lastMove ?? undefined) as Key[] | undefined,
      movable: {
        free: false,
        color: interactive ? turn : undefined,
        dests: interactive ? legalDests(chess) : new Map(),
        showDests: true,
        events: {
          after: (orig, dest) => {
            const piece = chess.get(orig as never)
            const promo = piece?.type === 'p' && (dest[1] === '8' || dest[1] === '1') ? 'q' : ''
            onMoveRef.current?.(`${orig}${dest}${promo}`)
          },
        },
      },
      drawable: { enabled: true, autoShapes: shapes },
    })
  }

  // Neueste Props für Ereignisse und das erste Zeichnen bereitstellen (vor den anderen Effekten).
  useLayoutEffect(() => {
    onMoveRef.current = onMove
    apply.current = update
  })

  // Brett einmal anlegen und sofort mit dem aktuellen Stand füllen.
  useEffect(() => {
    if (!el.current) return
    api.current = Chessground(el.current, { coordinates: true, animation: { enabled: true, duration: 180 } })
    apply.current()
    return () => {
      api.current?.destroy()
      api.current = null
    }
  }, [])

  useEffect(() => apply.current(), [fen, orientation, interactive, lastMove, arrows, badge])

  return <div className="board-wrap" data-fen={fen}><div ref={el} className="cg-board" /></div>
}
