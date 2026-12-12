// Kleines, statisches Brett als Bild (z. B. auf Eröffnungskarten). Nutzt Figurensatz und Brettfarben aus den Einstellungen.
import { Chess } from 'chess.js'
import { useMemo, type CSSProperties } from 'react'
import { BOARDS, getLook } from '../lib/theme'

export function MiniBoard({ san, fen, flip }: { san?: string[]; fen?: string; flip?: boolean }) {
  const board = useMemo(() => {
    const c = new Chess(fen)
    for (const m of san ?? []) { try { c.move(m) } catch { break } }
    const b = c.board()
    return flip ? b.map((r) => [...r].reverse()).reverse() : b
  }, [san, fen, flip])
  const look = getLook()
  const set = look.pieces === 'cburnett' ? 'celtic' : look.pieces
  const colors = BOARDS.find((b) => b.id === look.board) ?? BOARDS[0]
  return (
    <div className="mini-cg" aria-hidden="true" style={{ '--ml': colors.light, '--md': colors.dark } as CSSProperties}>
      {board.flatMap((row, r) => row.map((sq, f) => (
        <span key={`${r}${f}`} className={(r + f) % 2 ? 'd' : 'l'}>
          {sq && <img src={`${import.meta.env.BASE_URL}pieces/${set}/${sq.color}${sq.type.toUpperCase()}.svg`} alt="" loading="lazy" />}
        </span>
      )))}
    </div>
  )
}
