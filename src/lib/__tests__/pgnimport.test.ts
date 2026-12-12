import { describe, expect, it } from 'vitest'
import { parsePastedPgn, timeClassOf } from '../pgnimport'

const LICHESS = `[Event "Rated Rapid game"]
[Site "https://lichess.org/abcd1234"]
[Date "2026.12.10"]
[White "jannis_x"]
[Black "Gegner"]
[Result "0-1"]
[UTCDate "2026.12.10"]
[UTCTime "18:30:00"]
[WhiteElo "1210"]
[BlackElo "1250"]
[TimeControl "600+0"]

1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0

[Event "Casual"]
[White "Freund"]
[Black "jannis_x"]
[Result "1/2-1/2"]

1. d4 d5 2. c4 e6 1/2-1/2`

describe('parsePastedPgn', () => {
  it('erkennt Seite über den Namen und liest mehrere Partien', () => {
    const r = parsePastedPgn(LICHESS, 'auto', 'Jannis_X')
    expect(r.problems).toEqual([])
    expect(r.games).toHaveLength(2)
    expect(r.games[0].color).toBe('white')
    expect(r.games[0].opponentRating).toBe(1250)
    expect(r.games[0].url).toBe('https://lichess.org/abcd1234')
    expect(r.games[0].endTime).toBe(Date.parse('2026-12-10T18:30:00Z') / 1000)
    expect(r.games[1].color).toBe('black')
    expect(r.games[1].result).toBe('draw')
  })
  it('ohne Namen muss die Seite gewählt werden', () => {
    expect(parsePastedPgn(LICHESS, 'auto').problems[0]).toMatch(/Weiß oder Schwarz/)
    expect(parsePastedPgn(LICHESS, 'black').games[0].result).toBe('loss')
  })
  it('nur Züge ohne Kopf, und Unsinn', () => {
    const r = parsePastedPgn('1. e4 e5 2. Nf3 Nc6', 'white', '', 0)
    expect(r.games[0].opponent).toBe('Gegner')
    expect(r.games[0].result).toBe('draw')
    expect(parsePastedPgn('hallo welt', 'white').problems[0]).toMatch(/nicht lesbar|zu wenige/)
  })
  it('Bedenkzeit', () => {
    expect(timeClassOf('60+0')).toBe('bullet')
    expect(timeClassOf('300+3')).toBe('blitz')
    expect(timeClassOf('900+10')).toBe('rapid')
  })
})
