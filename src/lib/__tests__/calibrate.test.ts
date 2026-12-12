// Kalibrierung der Bot-Leiter: benachbarte Bots spielen gegeneinander. Läuft nur mit CALIBRATE=1.
// Erwartung bei der Elo-Differenz d: Score = 1 / (1 + 10^(-d/400)).
import { Chess } from 'chess.js'
import { describe, it } from 'vitest'
import { BOTS, botMove, type BotLevel } from '../bot'
import { createNodeEngine } from './nodeEngine'
import { writeFileSync, appendFileSync } from 'node:fs'

const OUT = '/tmp/calib.txt'

async function play(white: BotLevel, black: BotLevel, engine: ReturnType<typeof createNodeEngine>): Promise<number> {
  const c = new Chess()
  while (!c.isGameOver() && c.history().length < 160) {
    const bot = c.turn() === 'w' ? white : black
    const uci = await botMove(c.fen(), bot, engine)
    if (!uci) break
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined })
  }
  if (c.isCheckmate()) return c.turn() === 'w' ? 0 : 1
  if (c.isGameOver()) return 0.5
  const ev = await engine.evaluate(c.fen(), 12)
  const cp = 'mate' in ev.score ? (ev.score.mate > 0 ? 9999 : -9999) : ev.score.cp
  const white_cp = c.turn() === 'w' ? cp : -cp
  return white_cp > 300 ? 1 : white_cp < -300 ? 0 : 0.5
}

describe.skipIf(!process.env.CALIBRATE)('Bot-Kalibrierung', () => {
  it('benachbarte Bots', async () => {
    const engine = createNodeEngine()
    const games = Number(process.env.GAMES ?? 6)
    const from = Number(process.env.FROM ?? 0)
    const to = Number(process.env.TO ?? BOTS.length - 2)
    writeFileSync(OUT, '')
    for (let i = from; i <= to; i++) {
      const a = BOTS[i]
      const b = BOTS[i + 1]
      let scoreB = 0
      for (let g = 0; g < games; g++) {
        const bWhite = g % 2 === 0
        const r = bWhite ? await play(b, a, engine) : await play(a, b, engine)
        scoreB += bWhite ? r : 1 - r
      }
      const exp = 1 / (1 + 10 ** (-(b.rating - a.rating) / 400))
      appendFileSync(OUT, `${a.id}(${a.rating}) vs ${b.id}(${b.rating}): ${b.id} ${scoreB}/${games} = ${(scoreB / games).toFixed(2)}, erwartet ${exp.toFixed(2)}\n`)
    }
    engine.terminate()
  }, 3_600_000)
})
