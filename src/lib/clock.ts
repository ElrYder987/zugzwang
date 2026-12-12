// Schachuhr für Bot-Partien und Auswertung der eigenen Zeiteinteilung.

export interface TimeControl {
  id: string
  label: string
  baseMs: number
  incMs: number
}

export const TIME_CONTROLS: TimeControl[] = [
  { id: 'none', label: 'Ohne Uhr', baseMs: 0, incMs: 0 },
  { id: '10+0', label: '10 Minuten', baseMs: 600_000, incMs: 0 },
  { id: '15+10', label: '15 + 10', baseMs: 900_000, incMs: 10_000 },
]

/** Anzeige wie auf chess.com: 9:58, unter 20 Sekunden mit Zehnteln. */
export function fmtClock(ms: number): string {
  const t = Math.max(0, ms)
  const s = Math.floor(t / 1000)
  if (t < 20_000) return `0:${String(s).padStart(2, '0')}.${Math.floor((t % 1000) / 100)}`
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** PGN-Kommentar mit Restzeit, so wie chess.com ihn schreibt. Die Partie-Analyse liest ihn wieder. */
export function clkComment(ms: number): string {
  const s = Math.max(0, ms) / 1000
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = (s % 60).toFixed(1)
  return `[%clk ${h}:${String(m).padStart(2, '0')}:${sec.padStart(4, '0')}]`
}

export interface TimeReport {
  moves: number
  avgMs: number
  longest: { ms: number; moveNo: number } | null
  openingShare: number
  fastShare: number
  tips: string[]
}

/** Auswertung der eigenen Zugzeiten. moveTimes[i] = Zeit für den i-ten eigenen Zug. */
export function timeReport(moveTimes: number[], baseMs: number, leftMs: number, firstMoveNo = 1): TimeReport {
  const n = moveTimes.length
  const total = moveTimes.reduce((a, b) => a + b, 0)
  let longest: TimeReport['longest'] = null
  for (let i = 0; i < n; i++) if (!longest || moveTimes[i] > longest.ms) longest = { ms: moveTimes[i], moveNo: firstMoveNo + i }
  const opening = moveTimes.slice(0, 10).reduce((a, b) => a + b, 0)
  const fast = moveTimes.filter((ms) => ms < 3000).length
  const tips: string[] = []
  const openingShare = total ? opening / total : 0
  const fastShare = n ? fast / n : 0
  if (n >= 15 && openingShare > 0.4) tips.push('Du hast viel Zeit in den ersten 10 Zügen verbraucht. Eröffnungszüge, die du kennst, kannst du zügig spielen.')
  if (n >= 10 && fastShare > 0.5) tips.push('Mehr als die Hälfte deiner Züge kam in unter 3 Sekunden. Nimm dir für den Blunder-Check vor jedem Zug ein paar Sekunden.')
  if (baseMs && leftMs > baseMs * 0.6 && n >= 20) tips.push('Am Ende war noch mehr als die Hälfte deiner Zeit übrig. Die Zeit darfst du in kritischen Stellungen nutzen.')
  if (baseMs && leftMs < 60_000 && n < 40) tips.push('Du bist früh in Zeitnot geraten. Teile dir grob eine Minute pro 3 Züge ein.')
  if (longest && total && longest.ms > total * 0.2 && n >= 15) tips.push(`Ein einzelner Zug (Zug ${longest.moveNo}) hat über ein Fünftel deiner Zeit gekostet.`)
  return { moves: n, avgMs: n ? total / n : 0, longest, openingShare, fastShare, tips }
}
