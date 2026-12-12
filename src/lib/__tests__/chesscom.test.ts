import { describe, expect, it, vi } from 'vitest'
import { fetchRecentGames, toImportedGame, type ChessComGame } from '../chesscom'

const game = (over: Partial<ChessComGame> = {}): ChessComGame => ({
  url: 'https://www.chess.com/game/live/1',
  pgn: '1. e4 e5 *',
  time_class: 'rapid',
  time_control: '600',
  end_time: 1765555200,
  rated: true,
  rules: 'chess',
  white: { username: 'ElrYder', rating: 579, result: 'resigned' },
  black: { username: 'Gegner', rating: 600, result: 'win' },
  ...over,
})

describe('toImportedGame', () => {
  it('erkennt Farbe und Ergebnis unabhängig von Groß-/Kleinschreibung', () => {
    const g = toImportedGame(game(), 'elryder')!
    expect(g.color).toBe('white')
    expect(g.result).toBe('loss')
    expect(g.rating).toBe(579)
    expect(g.opponent).toBe('Gegner')
  })
  it('erkennt Remis', () => {
    const g = toImportedGame(game({ white: { username: 'ElrYder', rating: 579, result: 'repetition' } }), 'ElrYder')!
    expect(g.result).toBe('draw')
  })
  it('überspringt Varianten', () => {
    expect(toImportedGame(game({ rules: 'chess960' }), 'ElrYder')).toBeNull()
  })
})

describe('fetchRecentGames', () => {
  it('lädt die letzten Monate nacheinander', async () => {
    const calls: string[] = []
    let inFlight = 0
    const fetchFn = vi.fn(async (url: string) => {
      calls.push(url)
      inFlight++
      expect(inFlight).toBe(1)
      await new Promise((r) => setTimeout(r, 5))
      inFlight--
      const body = url.endsWith('/archives')
        ? { archives: ['a/2026/10', 'a/2026/11', 'a/2026/12'] }
        : { games: [game({ url: url })] }
      return new Response(JSON.stringify(body), { status: 200 })
    }) as unknown as typeof fetch
    const games = await fetchRecentGames('ElrYder', 2, undefined, fetchFn)
    expect(calls.slice(1)).toEqual(['a/2026/11', 'a/2026/12'])
    expect(games).toHaveLength(2)
  })
  it('meldet unbekannte Spieler verständlich', async () => {
    const fetchFn = (async () => new Response('{}', { status: 404 })) as unknown as typeof fetch
    await expect(fetchRecentGames('gibtsnicht', 1, undefined, fetchFn)).rejects.toThrow('Spieler nicht gefunden')
  })
})
