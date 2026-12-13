// Inhalts-Prüfung: Lektionen und Eröffnungslinien gegen Stockfish. Läuft nur mit AUDIT=1, schreibt /tmp/audit.txt.
import { Chess, SQUARES } from 'chess.js'
import { hangingPieces, hangingReason } from '../hanging'
import { describe, it } from 'vitest'
import { appendFileSync, writeFileSync } from 'node:fs'
import { LESSONS } from '../../lessons/content'
import { REPERTOIRE } from '../../openings/repertoire'
import { createNodeEngine } from './nodeEngine'
import type { Score } from '../winprob'

const OUT = '/tmp/audit.txt'
const log = (s: string) => appendFileSync(OUT, s + '\n')
const cpOf = (s: Score) => ('mate' in s ? (s.mate > 0 ? 10000 - s.mate * 10 : -10000 - s.mate * 10) : s.cp)
const DEPTH = Number(process.env.DEPTH ?? 16)

describe.skipIf(!process.env.AUDIT)('Inhalts-Prüfung', () => {
  it('Lektionen', async () => {
    const engine = createNodeEngine()
    writeFileSync(OUT, '')
    for (const l of LESSONS) {
      for (const [si, st] of l.steps.entries()) {
        const tag = `${l.id}#${si}`
        if (st.kind === 'line') {
          const c = new Chess(st.fen)
          const learner = (st.color ?? (c.turn() === 'w' ? 'white' : 'black'))[0]
          for (const [i, uci] of st.line.entries()) {
            const fen = c.fen()
            const mine = c.turn() === learner
            const ev = await engine.evaluate(fen, DEPTH, 4)
            const lines = ev.lines ?? []
            const best = lines[0] ? cpOf(lines[0].score) : 0
            // Bewertung des Linienzugs
            let played = lines.find((x) => x.pv[0] === uci)
            let playedCp: number
            if (played) playedCp = cpOf(played.score)
            else {
              const t = new Chess(fen)
              try { t.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined }) } catch { log(`${tag} ILLEGAL ${uci} @ ${fen}`); break }
              if (t.isCheckmate()) playedCp = 10000
              else if (t.isGameOver()) playedCp = 0
              else { const e2 = await engine.evaluate(t.fen(), DEPTH); playedCp = -cpOf(e2.score) }
            }
            const loss = best - playedCp
            if (mine) {
              if (loss > 80 && !(best > 9000 && playedCp > 9000)) log(`${tag} LEARNER ply${i} ${uci} loses ${loss} (best ${lines[0]?.pv[0]} ${best}) @ ${fen}`)
              const alts = st.alternatives?.[i] ?? []
              for (const x of lines.slice(0, 4)) {
                const xc = cpOf(x.score)
                const equal = Math.abs(xc - playedCp) <= 30 || (xc > 9000 && playedCp > 9000) || (playedCp > 600 && xc > 600 && playedCp < 9000 && Math.abs(xc - playedCp) < 150)
                if (x.pv[0] !== uci && !alts.includes(x.pv[0]) && equal) log(`${tag} ALT ply${i} ${x.pv[0]} (${xc}) as good as ${uci} (${playedCp}) not accepted @ ${fen}`)
              }
            } else if (loss > 150 && !(best > 9000 && playedCp > 9000)) log(`${tag} OPP ply${i} ${uci} loses ${loss} (best ${lines[0]?.pv[0]}) @ ${fen}`)
            c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined })
          }
        } else if (st.kind === 'play') {
          const ev = await engine.evaluate(st.fen, DEPTH)
          log(`${tag} PLAY goal=${st.goal} max=${st.maxMoves} eval=${JSON.stringify(ev.score)} best=${ev.bestMove}`)
        } else if (st.kind === 'squares') {
          const col = Array.isArray(st.answer) ? null : st.answer === 'hanging:w' ? 'w' : 'b'
          const ans = col ? hangingPieces(st.fen, col) : (st.answer as string[])
          log(`${tag} SQUARES answer=[${ans.join(',')}] | ${st.text.slice(0, 90)} | success=${st.success.slice(0, 160)}`)
          if (col) for (const sq of SQUARES) { const p = new Chess(st.fen).get(sq); if (p && p.color === col && p.type !== 'p' && p.type !== 'k') log(`    ${hangingReason(st.fen, sq, col)}`) }
        } else if (st.kind === 'choice' && st.fen) {
          const ev = await engine.evaluate(st.fen, DEPTH, 3)
          log(`${tag} CHOICE eval=${JSON.stringify(ev.score)} top=${(ev.lines ?? []).map((x) => x.pv[0] + ':' + cpOf(x.score)).join(',')} | ${st.text.slice(0, 80)} | correct=${st.options.filter((o) => o.correct).map((o) => o.text).join(' / ')}`)
        }
      }
    }
    engine.terminate()
  }, 3_600_000)

  it('Eröffnungen', async () => {
    const engine = createNodeEngine()
    for (const o of REPERTOIRE) {
      appendFileSync('/tmp/audit-progress.txt', o.id + '\n')
      const c = new Chess()
      for (const [i, san] of o.moves.split(/\s+/).entries()) {
        const fen = c.fen()
        let mv
        try { mv = c.move(san) } catch { log(`OPEN ${o.id} ILLEGAL ${san} ply${i}`); break }
        const ev = await engine.evaluate(fen, 14, 1)
        const best = cpOf(ev.score)
        const e2 = c.isGameOver() ? null : await engine.evaluate(c.fen(), 14)
        const playedCp = e2 ? -cpOf(e2.score) : 0
        const mine = (c.turn() === 'w' ? 'black' : 'white') === o.color
        const loss = best - playedCp
        if (loss > (mine ? 70 : 150)) log(`OPEN ${o.id} ${mine ? 'MINE' : 'opp'} ply${i} ${mv.san} loses ${loss} (best ${ev.bestMove})`)
      }
    }
    engine.terminate()
  }, 3_600_000)
})
