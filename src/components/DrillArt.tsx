// Kleine Brett-Illustrationen für die Brettblick-Übungen: ein 4x4-Ausschnitt mit Figuren und Markierungen.
const LIGHT = '#ebecd0'
const DARK = '#739552'
const S = 24

type Mark = { sq: [number, number]; piece?: string; ring?: string; dot?: string; fade?: boolean; label?: string; fill?: string }
type Arrow = { from: [number, number]; to: [number, number]; color: string; dashed?: boolean }

const ART: Record<string, { marks: Mark[]; arrows?: Arrow[]; overlay?: 'eye' | 'bar' | 'split' }> = {
  threat: { marks: [{ sq: [0, 0], piece: 'bQ' }, { sq: [3, 3], piece: 'wK' }, { sq: [2, 1], piece: 'wN' }], arrows: [{ from: [0, 0], to: [3, 3], color: '#e5533d' }] },
  cct: { marks: [{ sq: [1, 2], piece: 'wN' }, { sq: [0, 0], piece: 'bK', ring: '#e5533d' }, { sq: [3, 1], piece: 'bR', ring: '#f5b83d' }], arrows: [{ from: [1, 2], to: [0, 0], color: '#e5533d' }, { from: [1, 2], to: [3, 1], color: '#f5b83d' }] },
  hanging: { marks: [{ sq: [1, 1], piece: 'bB', ring: '#e5533d' }, { sq: [2, 3], piece: 'wR', ring: '#e5533d' }, { sq: [3, 0], piece: 'wP' }, { sq: [0, 2], piece: 'bP' }] },
  calc: { marks: [{ sq: [3, 0], piece: 'wQ' }, { sq: [0, 3], piece: 'bK' }, { sq: [1, 3], dot: '#81b64c' }], arrows: [{ from: [3, 0], to: [1, 2], color: '#81b64c', dashed: true }, { from: [1, 2], to: [0, 3], color: '#81b64c', dashed: true }] },
  blind: { marks: [{ sq: [1, 1], piece: 'wN', fade: true }, { sq: [2, 2], piece: 'bB', fade: true }], overlay: 'eye' },
  memory: { marks: [{ sq: [0, 1], piece: 'bR' }, { sq: [1, 3], piece: 'bK', fade: true }, { sq: [2, 0], piece: 'wB', fade: true }, { sq: [3, 2], piece: 'wK' }] },
  eval: { marks: [{ sq: [0, 0], piece: 'bK' }, { sq: [2, 1], piece: 'wQ' }, { sq: [3, 2], piece: 'wK' }], overlay: 'bar' },
  coords: { marks: [{ sq: [1, 2], fill: '#f5b83d', label: 'e4' }] },
  colors: { marks: [], overlay: 'split' },
  knight: { marks: [{ sq: [3, 0], piece: 'wN' }, { sq: [0, 1], dot: '#f5b83d' }, { sq: [1, 1], dot: '#81b64c' }], arrows: [{ from: [3, 0], to: [1, 1], color: '#81b64c' }] },
}

const c = ([r, f]: [number, number]) => [f * S + S / 2, r * S + S / 2] as const

export function DrillArt({ id }: { id: string }) {
  const art = ART[id]
  if (!art) return null
  const base = import.meta.env.BASE_URL
  return (
    <svg className="drill-art" viewBox={`0 0 ${4 * S} ${4 * S}`} aria-hidden>
      <defs>
        {art.arrows?.map((a, i) => (
          <marker key={i} id={`ah-${id}-${i}`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.4" markerHeight="3.4" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill={a.color} />
          </marker>
        ))}
      </defs>
      {Array.from({ length: 16 }, (_, i) => {
        const r = Math.floor(i / 4)
        const f = i % 4
        return <rect key={i} x={f * S} y={r * S} width={S} height={S} fill={(r + f) % 2 ? DARK : LIGHT} />
      })}
      {art.overlay === 'split' && (
        <>
          <rect x={0} y={0} width={2 * S} height={4 * S} fill={LIGHT} />
          <rect x={2 * S} y={0} width={2 * S} height={4 * S} fill={DARK} />
          <text x={S} y={2 * S + 6} textAnchor="middle" className="drill-art-q">?</text>
          <text x={3 * S} y={2 * S + 6} textAnchor="middle" className="drill-art-q light">?</text>
        </>
      )}
      {art.marks.map((m, i) => {
        const [x, y] = c(m.sq)
        return (
          <g key={i}>
            {m.fill && <rect x={x - S / 2} y={y - S / 2} width={S} height={S} fill={m.fill} />}
            {m.label && <text x={x} y={y + 4} textAnchor="middle" className="drill-art-label">{m.label}</text>}
            {m.ring && <circle cx={x} cy={y} r={S / 2 - 1.5} fill="none" stroke={m.ring} strokeWidth={2.5} />}
            {m.dot && <circle cx={x} cy={y} r={4.5} fill={m.dot} />}
            {m.piece && <image href={`${base}pieces/celtic/${m.piece}.svg`} x={x - S / 2 + 1} y={y - S / 2 + 1} width={S - 2} height={S - 2} opacity={m.fade ? 0.35 : 1} />}
          </g>
        )
      })}
      {art.arrows?.map((a, i) => {
        const [x1, y1] = c(a.from)
        const [x2, y2] = c(a.to)
        const k = 0.78
        return <line key={i} x1={x1} y1={y1} x2={x1 + (x2 - x1) * k} y2={y1 + (y2 - y1) * k} stroke={a.color} strokeWidth={4} strokeLinecap="round" strokeDasharray={a.dashed ? '1 6' : undefined} markerEnd={`url(#ah-${id}-${i})`} opacity={0.9} />
      })}
      {art.overlay === 'eye' && (
        <g transform={`translate(${2 * S} ${2 * S})`}>
          <circle r={17} fill="rgba(38,37,34,.82)" />
          <path d="M-10 0 Q0 -9 10 0 Q0 9 -10 0 Z" fill="none" stroke="#fff" strokeWidth={2} />
          <circle r={3} fill="#fff" />
          <line x1={-10} y1={9} x2={10} y2={-9} stroke="#e5533d" strokeWidth={2.5} strokeLinecap="round" />
        </g>
      )}
      {art.overlay === 'bar' && (
        <g>
          <rect x={4 * S - 8} y={0} width={8} height={4 * S} fill="#403d39" />
          <rect x={4 * S - 8} y={S * 1.2} width={8} height={4 * S - S * 1.2} fill="#f2f1ee" />
        </g>
      )}
    </svg>
  )
}
