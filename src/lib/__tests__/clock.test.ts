import { describe, expect, it } from 'vitest'
import { parseClock } from '../analyze'
import { clkComment, fmtClock, timeReport } from '../clock'

describe('clock', () => {
  it('formatiert', () => {
    expect(fmtClock(598_000)).toBe('9:58')
    expect(fmtClock(12_345)).toBe('0:12.3')
    expect(fmtClock(-5)).toBe('0:00.0')
  })
  it('schreibt PGN-Uhren, die die Analyse liest', () => {
    expect(clkComment(598_000)).toBe('[%clk 0:09:58.0]')
    expect(parseClock(clkComment(65_500))).toBeCloseTo(65.5)
  })
  it('wertet Zeiteinteilung aus', () => {
    const fast = Array.from({ length: 20 }, () => 1500)
    const r = timeReport(fast, 600_000, 570_000)
    expect(r.tips.some((t) => t.includes('unter 3 Sekunden'))).toBe(true)
    expect(r.tips.some((t) => t.includes('Hälfte deiner Zeit übrig'))).toBe(true)
    const slowStart = [...Array.from({ length: 10 }, () => 40_000), ...Array.from({ length: 10 }, () => 8000)]
    expect(timeReport(slowStart, 600_000, 0).tips.some((t) => t.includes('ersten 10 Zügen'))).toBe(true)
    expect(timeReport([], 0, 0).avgMs).toBe(0)
  })
})
