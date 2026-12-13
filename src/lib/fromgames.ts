// Training aus den eigenen Partien: Gewinnstellungen verwerten, schlechtere Stellungen halten
// und Patzer in einer ablaufenden Partie erkennen (nach dem Vorbild von Aimchess).
import type { StoredGame } from './db'

export interface Scenario {
  id: string
  gameId: string
  kind: 'convert' | 'hold'
  fen: string
  /** Halbzug in der Partie, ab dem die Übung beginnt */
  ply: number
  /** Gewinnwahrscheinlichkeit des Spielers in dieser Stellung (0 bis 100) */
  win: number
  opponent: string
  date: number
  result: StoredGame['result']
  /** Was in der Partie wirklich passiert ist */
  story: string
}

const myWin = (g: StoredGame, winWhite: number) => (g.color === 'white' ? winWhite : 100 - winWhite)

/**
 * Sucht pro Partie höchstens eine Stellung zum Verwerten (klar gewonnen, aber nicht gewonnen)
 * und eine zum Verteidigen (deutlich schlechter, aber noch nicht verloren). Immer mit dem Spieler am Zug.
 */
export function findScenarios(games: StoredGame[]): Scenario[] {
  const out: Scenario[] = []
  for (const g of games) {
    const a = g.analysis
    if (!a) continue
    const myChar = g.color === 'white' ? 'w' : 'b'
    // Stellung nach jedem Gegnerzug = ich bin am Zug
    const mine = a.moves.filter((m) => m.color !== g.color && m.fenAfter.split(' ')[1] === myChar && m.ply >= 10)
    if (g.result !== 'win') {
      const hit = mine.find((m) => myWin(g, m.winWhite) >= 85 && myWin(g, m.winWhite) <= 97)
      if (hit) {
        const end = g.result === 'draw' ? 'endete aber mit einem Draw' : 'ging aber verloren'
        out.push({ id: `${g.id}-c`, gameId: g.id, kind: 'convert', fen: hit.fenAfter, ply: hit.ply + 1, win: myWin(g, hit.winWhite), opponent: g.opponent, date: g.endTime, result: g.result, story: `Hier standest du klar auf Gewinn, die Partie ${end}.` })
      }
    }
    const hold = mine.find((m) => {
      const w = myWin(g, m.winWhite)
      return w >= 15 && w <= 35
    })
    if (hold) {
      out.push({ id: `${g.id}-h`, gameId: g.id, kind: 'hold', fen: hold.fenAfter, ply: hold.ply + 1, win: myWin(g, hold.winWhite), opponent: g.opponent, date: g.endTime, result: g.result, story: g.result === 'loss' ? 'Aus dieser Stellung hast du verloren.' : 'Diese Stellung hast du damals noch gerettet.' })
    }
  }
  return out.sort((x, y) => y.date - x.date)
}

export interface BlunderSpot {
  gameId: string
  /** Halbzüge, die abgespielt werden (inkl. des Patzers) */
  startPly: number
  blunderPly: number
  opponent: string
  color: 'white' | 'black'
}

/** Ausschnitte für „Fehler finden“: einige Halbzüge vor einem eigenen Blunder. */
export function findBlunderSpots(games: StoredGame[]): BlunderSpot[] {
  const out: BlunderSpot[] = []
  for (const g of games) {
    const a = g.analysis
    if (!a) continue
    const b = a.moves.find((m) => m.color === g.color && m.label === 'blunder' && m.ply >= 6)
    if (b) out.push({ gameId: g.id, startPly: Math.max(0, b.ply - 6), blunderPly: b.ply, opponent: g.opponent, color: g.color })
  }
  return out
}
