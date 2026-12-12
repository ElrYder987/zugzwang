import { describe, expect, it } from 'vitest'
import { mergeNews, parseAtom, parseBroadcastTop } from '../news'
import { CLASSICS, classicGames, guessPoints, parseRound, splitPgn } from '../guess'

const TOP = {
  active: [{ tour: { id: 't1', name: 'WCC 2026', slug: 'wcc', url: 'https://lichess.org/broadcast/wcc/t1', image: 'https://image.lichess1.org/x.webp', dates: [1765000000000, 1766000000000] }, round: { id: 'r13', name: 'Round 13', url: 'https://lichess.org/broadcast/wcc/round-13/r13', startsAt: 1765500000000 } }],
  upcoming: [],
  past: { currentPageResults: [{ tour: { id: 't2', name: 'Old Open', url: '/broadcast/old/t2', dates: [1700000000000] }, round: { id: 'r9', name: 'Round 9' } }, { broken: true }] },
}

describe('news', () => {
  it('liest Übertragungen defensiv', () => {
    const items = parseBroadcastTop(TOP)
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({ kind: 'live', title: 'WCC 2026', roundId: 'r13', subtitle: 'Round 13' })
    expect(items[1].url).toBe('https://lichess.org/broadcast/old/t2')
    expect(parseBroadcastTop(null)).toEqual([])
    expect(parseBroadcastTop({ active: 'x' })).toEqual([])
  })
  it('liest Atom-Feeds', () => {
    const xml = `<feed><entry><title>Game of the Month &amp; more</title><link rel="alternate" href="https://lichess.org/@/Lichess/blog/gotm/abc"/><published>2026-12-01T10:00:00Z</published></entry><entry><title>x</title></entry></feed>`
    const items = parseAtom(xml)
    expect(items).toHaveLength(1)
    expect(items[0].title).toBe('Game of the Month & more')
  })
  it('sortiert live zuerst, dann nach Datum', () => {
    const m = mergeNews(parseBroadcastTop(TOP), [{ id: 'b', kind: 'blog', title: 'B', url: 'u', date: 1765900000000 }])
    expect(m.map((i) => i.id)).toEqual(['b-t1', 'b', 'b-t2'])
  })
})

describe('guess', () => {
  it('liest Runden-PGNs mit mehreren Partien', () => {
    const one = `[Event "X"]\n[White "A"]\n[Black "B"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 11. Nbd2 Bb7 12. Bc2 Re8 13. Nf1 Bf8 14. Ng3 g6 15. a4 c5 *`
    const short = `[Event "Y"]\n[White "C"]\n[Black "D"]\n[Result "1-0"]\n\n1. e4 e5 1-0`
    expect(splitPgn(`${one}\n\n${short}\n`)).toHaveLength(2)
    const games = parseRound(`${one}\n\n${short}`)
    expect(games).toHaveLength(1)
    expect(games[0].moves[0].uci).toBe('e2e4')
    expect(games[0].startPly).toBe(16)
  })
  it('Klassiker sind gültig', () => {
    const games = classicGames()
    expect(games).toHaveLength(CLASSICS.length)
    for (const g of games) expect(g.moves[g.moves.length - 1].san).toMatch(/#$/)
    const morphy = games.find((g) => g.white === 'Paul Morphy')!
    expect(morphy.moves).toHaveLength(33)
    expect(morphy.moves[32].san).toBe('Rd8#')
  })
  it('vergibt Punkte', () => {
    expect(guessPoints(true, 30)).toBe(5)
    expect(guessPoints(false, 1)).toBe(4)
    expect(guessPoints(false, 25)).toBe(0)
  })
})
