// Erzeugt realistische Partien im Bereich 500–700 (Bot gegen Bot) für End-to-End-Tests. Läuft nur mit GENGAMES=1.
import { Chess } from 'chess.js'
import { describe, it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { BOTS, botMove } from '../bot'
import { createNodeEngine } from './nodeEngine'

describe.skipIf(!process.env.GENGAMES)('Testpartien', () => {
  it('erzeugen', async () => {
    const engine = createNodeEngine()
    const me = BOTS.find((b) => b.id === 'lukas')!
    const opps = ['bert', 'lukas', 'nina'].map((id) => BOTS.find((b) => b.id === id)!)
    const games = []
    const n = Number(process.env.N ?? 12)
    for (let g = 0; g < n; g++) {
      const opp = opps[g % 3]
      const meWhite = g % 2 === 0
      const c = new Chess()
      c.header('Event', 'Live Chess', 'White', meWhite ? 'ElrYder' : `Gegner${g}`, 'Black', meWhite ? `Gegner${g}` : 'ElrYder')
      let clk = [600, 600]
      while (!c.isGameOver() && c.history().length < 140) {
        const bot = (c.turn() === 'w') === meWhite ? me : opp
        const uci = await botMove(c.fen(), bot, engine)
        if (!uci) break
        c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined })
        const side = c.history().length % 2 === 1 ? 0 : 1
        clk[side] = Math.max(1, clk[side] - Math.round(3 + Math.random() * 15))
        const s = clk[side]
        c.setComment(`[%clk 0:${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}]`)
      }
      let result = '1/2-1/2'
      if (c.isCheckmate()) result = c.turn() === 'w' ? '0-1' : '1-0'
      else if (!c.isGameOver()) result = '1/2-1/2'
      c.header('Result', result)
      const myWin = (result === '1-0') === meWhite && result !== '1/2-1/2'
      const draw = result === '1/2-1/2'
      games.push({ url: `https://www.chess.com/game/live/9${g}`, pgn: c.pgn(), meWhite, myRes: draw ? 'agreed' : myWin ? 'win' : 'checkmated', oppRes: draw ? 'agreed' : myWin ? 'checkmated' : 'win', opp: opp.rating, plies: c.history().length })
    }
    writeFileSync('/tmp/e2e/realgames.json', JSON.stringify(games))
    engine.terminate()
  }, 1_800_000)
})
