// Feld-Aufgaben mit fester Antwort: Die Antwort muss genau die Felder enthalten, die die Frage meint.
import { Chess, type Square } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { LESSONS } from '../../lessons/content'

const FILES = 'abcdefgh'
function pawns(fen: string, color: 'w' | 'b'): string[] {
  const c = new Chess(fen)
  const out: string[] = []
  for (const f of FILES) for (let r = 1; r <= 8; r++) {
    const p = c.get(`${f}${r}` as Square)
    if (p && p.type === 'p' && p.color === color) out.push(`${f}${r}`)
  }
  return out
}
function isolated(fen: string, color: 'w' | 'b'): string[] {
  const own = pawns(fen, color)
  return own.filter((sq) => !own.some((o) => Math.abs(FILES.indexOf(o[0]) - FILES.indexOf(sq[0])) === 1))
}
function passed(fen: string, color: 'w' | 'b'): string[] {
  const them = pawns(fen, color === 'w' ? 'b' : 'w')
  return pawns(fen, color).filter((sq) => !them.some((o) => Math.abs(FILES.indexOf(o[0]) - FILES.indexOf(sq[0])) <= 1 && (color === 'w' ? Number(o[1]) > Number(sq[1]) : Number(o[1]) < Number(sq[1]))))
}

describe('Feld-Aufgaben in Lektionen', () => {
  for (const l of LESSONS) l.steps.forEach((s, i) => {
    if (s.kind !== 'squares' || !Array.isArray(s.answer)) return
    const color = /\*\*?schwarz/i.test(s.text) || /schwarze/i.test(s.text) ? 'b' : 'w'
    if (/isoliert/i.test(s.text)) it(`${l.id}#${i} isoliert`, () => expect(isolated(s.fen, color).sort()).toEqual([...s.answer].sort()))
    if (/passed pawn/i.test(s.text)) it(`${l.id}#${i} passed`, () => expect(passed(s.fen, color).sort()).toEqual([...s.answer].sort()))
  })
})
