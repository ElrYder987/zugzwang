// Gewinnchancen-Balken: weißer Anteil = Gewinnwahrscheinlichkeit von Weiß.
import type { Score } from '../lib/winprob'
import { formatScore } from '../lib/analyze'

export function EvalBar({ winWhite, score, orientation }: { winWhite: number; score: Score; orientation: 'white' | 'black' }) {
  const white = Math.max(2, Math.min(98, winWhite))
  const whiteAtBottom = orientation === 'white'
  const leader = winWhite >= 50 ? 'white' : 'black'
  return (
    <div className={`evalbar ${whiteAtBottom ? '' : 'flipped'}`} title={`Gewinnchance Weiß ${winWhite.toFixed(0)} %`}>
      <div className="evalbar-white" style={{ height: `${white}%` }} />
      <span className={`evalbar-label ${leader === 'white' ? 'on-white' : 'on-black'} ${(leader === 'white') === whiteAtBottom ? 'bottom' : 'top'}`}>
        {formatScore(score).replace('+', '').replace('-', '')}
      </span>
    </div>
  )
}
