// Zugriff auf die öffentliche chess.com Published-Data API.
// Anfragen laufen bewusst nacheinander: parallele Anfragen können mit HTTP 429 abgelehnt werden.

const BASE = 'https://api.chess.com/pub/player'

export interface ChessComSide {
  username: string
  rating: number
  result: string
}

export interface ChessComGame {
  url: string
  pgn?: string
  time_class: string
  time_control: string
  end_time: number
  rated: boolean
  rules: string
  white: ChessComSide
  black: ChessComSide
}

export type GameResult = 'win' | 'loss' | 'draw'

export interface ImportedGame {
  id: string
  url: string
  pgn: string
  endTime: number
  timeClass: string
  timeControl: string
  color: 'white' | 'black'
  opponent: string
  opponentRating: number
  rating: number
  result: GameResult
  rated: boolean
}

const DRAW_RESULTS = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'])

export function resultFor(side: ChessComSide): GameResult {
  if (side.result === 'win') return 'win'
  if (DRAW_RESULTS.has(side.result)) return 'draw'
  return 'loss'
}

/** Wandelt eine chess.com-Partie in unser Format um. Gibt null zurück für Varianten oder Partien ohne PGN. */
export function toImportedGame(game: ChessComGame, username: string): ImportedGame | null {
  if (game.rules !== 'chess' || !game.pgn) return null
  const name = username.toLowerCase()
  const isWhite = game.white.username.toLowerCase() === name
  const isBlack = game.black.username.toLowerCase() === name
  if (!isWhite && !isBlack) return null
  const me = isWhite ? game.white : game.black
  const opp = isWhite ? game.black : game.white
  return {
    id: game.url,
    url: game.url,
    pgn: game.pgn,
    endTime: game.end_time,
    timeClass: game.time_class,
    timeControl: game.time_control,
    color: isWhite ? 'white' : 'black',
    opponent: opp.username,
    opponentRating: opp.rating,
    rating: me.rating,
    result: resultFor(me),
    rated: game.rated,
  }
}

async function getJson<T>(url: string, fetchFn: typeof fetch): Promise<T> {
  const res = await fetchFn(url)
  if (res.status === 404) throw new Error('Spieler nicht gefunden')
  if (res.status === 429) throw new Error('chess.com bittet um eine Pause (zu viele Anfragen). Bitte gleich nochmal versuchen.')
  if (!res.ok) throw new Error(`chess.com antwortet mit Fehler ${res.status}`)
  return (await res.json()) as T
}

export async function fetchArchiveList(username: string, fetchFn: typeof fetch = fetch): Promise<string[]> {
  const data = await getJson<{ archives: string[] }>(`${BASE}/${encodeURIComponent(username.toLowerCase())}/games/archives`, fetchFn)
  return data.archives
}

export async function fetchMonth(archiveUrl: string, username: string, fetchFn: typeof fetch = fetch): Promise<ImportedGame[]> {
  const data = await getJson<{ games: ChessComGame[] }>(archiveUrl, fetchFn)
  return data.games.map((g) => toImportedGame(g, username)).filter((g): g is ImportedGame => g !== null)
}

/**
 * Lädt alle Partien der letzten `months` Monate, Monat für Monat nacheinander.
 */
export async function fetchRecentGames(
  username: string,
  months = 3,
  onProgress?: (done: number, total: number) => void,
  fetchFn: typeof fetch = fetch,
): Promise<ImportedGame[]> {
  const archives = (await fetchArchiveList(username, fetchFn)).slice(-months)
  const all: ImportedGame[] = []
  for (let i = 0; i < archives.length; i++) {
    all.push(...(await fetchMonth(archives[i], username, fetchFn)))
    onProgress?.(i + 1, archives.length)
  }
  return all
}
