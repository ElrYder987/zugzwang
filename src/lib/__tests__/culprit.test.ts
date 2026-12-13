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
    expect(fmtCp(-10000)).toBe('Mate gegen dich')
  })
})

import { mainThemeName } from '../puzzles'
describe('mainThemeName', () => {
  it('nimmt das Motiv statt alphabetisch ersten Tag', () => {
    expect(mainThemeName({ themes: ['crushing', 'fork', 'middlegame', 'short'] })).toBe('Fork')
    expect(mainThemeName({ themes: ['fork', 'mate', 'mateIn2', 'middlegame'] })).toBe('Fork')
    expect(mainThemeName({ themes: ['mate', 'mateIn2', 'smotheredMate'] })).toBe('Smothered Mate')
    expect(mainThemeName({ themes: ['advantage', 'long'] })).toBe('Taktik')
  })
})

import { endReason } from '../stats'
describe('endReason', () => {
  it('Draw durch Zeit gegen ungenügendes Material ist ein Draw', () => {
    expect(endReason('[Termination "Game drawn by timeout vs insufficient material"]')).toBe('remis')
    expect(endReason('[Termination "ElrYder won on time"]')).toBe('zeit')
  })
})
