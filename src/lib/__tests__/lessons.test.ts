// Prüft alle Lektionen: legale Stellungen und Züge, und dass die erwarteten Lösungszüge
// laut Stockfish wirklich gut sind (höchstens 5 Prozentpunkte schlechter als der beste Zug).
import { Chess } from 'chess.js'
import { afterAll, describe, expect, it } from 'vitest'
import { LESSONS } from '../../lessons/content'
import { playUci } from '../analyze'
import { hangingPieces } from '../hanging'
import { THEME_NAMES } from '../puzzles'
import { userCp } from '../goals'
import { winForMover, winPercent } from '../winprob'
import { createNodeEngine } from './nodeEngine'

const engine = createNodeEngine()
afterAll(() => engine.terminate())

describe('Lektionen', () => {
  it('haben eindeutige IDs', () => {
    const ids = LESSONS.map((l) => l.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  for (const lesson of LESSONS) {
    describe(lesson.title, () => {
      lesson.steps.forEach((step, i) => {
        if ('fen' in step && step.fen) {
          it(`Schritt ${i + 1}: Stellung ist legal`, () => {
            expect(() => new Chess(step.fen)).not.toThrow()
          })
        }
        if (step.kind === 'line') {
          it(`Schritt ${i + 1}: Lösungsweg ist legal und stark`, async () => {
            let fen = step.fen
            const color = step.color ?? (step.fen.split(' ')[1] === 'w' ? 'white' : 'black')
            const userFirst = (step.fen.split(' ')[1] === 'w') === (color === 'white')
            for (let p = 0; p < step.line.length; p++) {
              const isUser = (p % 2 === 0) === userFirst
              const candidates = [step.line[p], ...(isUser ? step.alternatives?.[p] ?? [] : [])]
              for (const uci of candidates) {
                const m = playUci(fen, uci)
                expect(m, `${uci} in ${fen}`).not.toBeNull()
                if (isUser) {
                  const best = await engine.evaluate(fen, 14)
                  const after = new Chess(m!.after)
                  const winAfter = after.isCheckmate() ? 100 : winForMover((await engine.evaluate(m!.after, 14)).score)
                  const loss = winPercent(best.score) - winAfter
                  expect(loss, `${lesson.id} Schritt ${i + 1}: ${uci} verliert ${loss.toFixed(1)} (bester Zug ${best.bestMove})`).toBeLessThanOrEqual(5)
                }
              }
              fen = playUci(fen, step.line[p])!.after
            }
          })
        }
        if (step.kind === 'puzzles') {
          it(`Schritt ${i + 1}: Puzzle-Motiv existiert`, () => {
            expect(THEME_NAMES[step.theme]).toBeTruthy()
          })
        }
        if (step.kind === 'choice') {
          it(`Schritt ${i + 1}: genau eine richtige Antwort`, () => {
            expect(step.options.filter((o) => o.correct)).toHaveLength(1)
          })
        }
        if (step.kind === 'squares' && typeof step.answer === 'string') {
          it(`Schritt ${i + 1}: hängende Figuren werden berechnet`, () => {
            expect(Array.isArray(hangingPieces(step.fen, step.answer === 'hanging:w' ? 'w' : 'b'))).toBe(true)
          })
        }
        if (step.kind === 'play') {
          it(`Schritt ${i + 1}: Ziel passt zur Engine-Bewertung`, async () => {
            const ev = await engine.evaluate(step.fen, 16)
            const cp = userCp(ev.score, true)
            if (step.goal === 'draw') expect(cp, `${lesson.id}: ${cp}`).toBeGreaterThan(-150)
            else expect(cp, `${lesson.id}: ${cp}`).toBeGreaterThan(400)
          })
        }
      })
    })
  }
})
