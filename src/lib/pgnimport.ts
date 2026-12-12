// Partien per PGN einfügen, z. B. von Lichess, aus einem Turnier oder einer Partie am Brett.
// Sie landen wie chess.com-Partien in der Analyse und liefern Fehlerkarten.
import { Chess } from 'chess.js'
import type { GameResult, ImportedGame } from './chesscom'

export type Side = 'auto' | 'white' | 'black'

function splitGames(text: string): string[] {
  const t = text.replace(/\r/g, '').trim()
  if (!t) return []
  if (!t.startsWith('[')) return [t]
  // Partien beginnen mit einem Kopf in eckigen Klammern; Kopf und Züge trennt nur eine Leerzeile ohne "[" danach.
  return t.split(/\n\s*\n(?=\[)/)
}

function hash(s: string): string {
  let h = 0
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) >>> 0
  return h.toString(36)
}

export function timeClassOf(tc: string | undefined): string {
  const base = Number((tc ?? '').split('+')[0])
  if (!base) return 'rapid'
  if (base < 180) return 'bullet'
  if (base < 600) return 'blitz'
  if (base <= 3600) return 'rapid'
  return 'daily'
}

export interface PgnImportResult {
  games: ImportedGame[]
  /** Partien, die nicht gelesen werden konnten oder bei denen unklar ist, welche Seite du warst */
  problems: string[]
}

export function parsePastedPgn(text: string, side: Side, username = '', now = Date.now()): PgnImportResult {
  const games: ImportedGame[] = []
  const problems: string[] = []
  splitGames(text).forEach((raw, i) => {
    const c = new Chess()
    try { c.loadPgn(raw) } catch { problems.push(`Partie ${i + 1}: PGN nicht lesbar.`); return }
    if (c.history().length < 2) { problems.push(`Partie ${i + 1}: zu wenige Züge.`); return }
    const h = c.getHeaders()
    const user = username.trim().toLowerCase()
    let color: 'white' | 'black' | null = side === 'auto' ? null : side
    if (!color && user) color = (h.White ?? '').toLowerCase() === user ? 'white' : (h.Black ?? '').toLowerCase() === user ? 'black' : null
    if (!color) { problems.push(`Partie ${i + 1}: Wähle, ob du Weiß oder Schwarz warst.`); return }
    const res = h.Result ?? '*'
    const result: GameResult = res === '1/2-1/2' || res === '*' ? 'draw' : (res === '1-0') === (color === 'white') ? 'win' : 'loss'
    const dateStr = (h.UTCDate ?? h.Date ?? '').replace(/\./g, '-')
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? Date.parse(`${dateStr}T${h.UTCTime ?? '12:00:00'}Z`) : NaN
    const endTime = Math.floor((Number.isFinite(parsed) ? parsed : now) / 1000)
    const opp = color === 'white' ? 'Black' : 'White'
    games.push({
      id: `pgn-${hash(c.pgn())}`,
      url: h.Site?.startsWith('http') ? h.Site : '',
      pgn: c.pgn(),
      endTime,
      timeClass: timeClassOf(h.TimeControl),
      timeControl: h.TimeControl ?? '',
      color,
      opponent: h[opp] && h[opp] !== '?' ? h[opp] : 'Gegner',
      opponentRating: Number(h[`${opp}Elo`]) || 0,
      rating: Number(h[`${color === 'white' ? 'White' : 'Black'}Elo`]) || 0,
      result,
      rated: false,
    })
  })
  return { games, problems }
}
