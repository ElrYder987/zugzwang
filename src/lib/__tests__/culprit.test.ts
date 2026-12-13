import { describe, expect, it } from 'vitest'
import { culpritIndex, fmtCp } from '../goals'

describe('culpritIndex', () => {
  it('findet den Zug mit dem größten Verlust', () => {
    expect(culpritIndex(600, [620, 580, 90, 60])).toBe(2)
  })
  it('nimmt den ersten Zug, wenn er alles verspielt', () => {
    expect(culpritIndex(700, [100, 120])).toBe(0)
  })
  it('ohne Bewertungen den letzten Zug', () => {
    expect(culpritIndex(null, [null, null])).toBe(1)
  })
  it('Matt gegen den Nutzer zählt als großer Verlust', () => {
    expect(culpritIndex(500, [480, 300, -10000])).toBe(2)
  })
})

describe('fmtCp', () => {
  it('formatiert deutsch', () => {
    expect(fmtCp(520)).toBe('+5,2')
    expect(fmtCp(-80)).toBe('-0,8')
    expect(fmtCp(-10000)).toBe('Matt gegen dich')
  })
})
