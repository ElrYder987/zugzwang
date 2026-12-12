// Verlauf der Gewinnchance von Weiß über die Partie, Klick springt zum Zug.
import type { MoveReview } from '../lib/analyze'
import { LABELS } from '../lib/labels'

export function WinChart({ moves, start, current, onSelect }: { moves: MoveReview[]; start: number; current: number; onSelect: (ply: number) => void }) {
  const W = 600, H = 90
  const pts = [start, ...moves.map((m) => m.winWhite)]
  const x = (i: number) => (pts.length <= 1 ? 0 : (i / (pts.length - 1)) * W)
  const y = (w: number) => H - (w / 100) * H
  const line = pts.map((w, i) => `${x(i).toFixed(1)},${y(w).toFixed(1)}`).join(' ')
  const area = `0,${H} ${line} ${W},${H}`
  return (
    <svg className="winchart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Verlauf der Gewinnchance">
      <rect x="0" y="0" width={W} height={H} fill="#3a3936" />
      <polygon points={area} fill="#f0f0ee" />
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="#888" strokeDasharray="3 3" strokeWidth="1" />
      {current >= 0 && <line x1={x(current + 1)} x2={x(current + 1)} y1="0" y2={H} stroke="#81b64c" strokeWidth="2" />}
      {moves.map((m, i) =>
        ['blunder', 'mistake', 'miss', 'brilliant', 'great'].includes(m.label) ? (
          <circle key={i} cx={x(i + 1)} cy={y(m.winWhite)} r="4" fill={LABELS[m.label].color} stroke="#222" />
        ) : null,
      )}
      {pts.slice(1).map((_, i) => (
        <rect key={`hit${i}`} x={x(i + 1) - W / pts.length / 2} y="0" width={W / pts.length} height={H} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => onSelect(i)} />
      ))}
    </svg>
  )
}
