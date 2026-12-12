// Baut aus der Lichess-Puzzle-Datenbank (CC0) kleine JSON-Dateien pro Motiv.
// Aufruf: zstd -dc lichess_db_puzzle.csv.zst | node scripts/build-puzzles.mjs
//     oder: node scripts/build-puzzles.mjs data/puzzles-sample.csv
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { join } from 'node:path'

export const THEMES = [
  'mateIn1', 'mateIn2', 'backRankMate', 'fork', 'pin', 'skewer', 'discoveredAttack', 'hangingPiece',
  'trappedPiece', 'deflection', 'attraction', 'doubleCheck', 'sacrifice', 'defensiveMove',
  'pawnEndgame', 'rookEndgame', 'promotion', 'opening', 'middlegame', 'endgame',
  'mateIn3', 'smotheredMate', 'anastasiaMate', 'arabianMate', 'bodenMate', 'hookMate', 'dovetailMate',
  'quietMove', 'intermezzo', 'xRayAttack', 'clearance', 'capturingDefender', 'zugzwang', 'exposedKing', 'kingsideAttack',
  'queenEndgame', 'knightEndgame', 'bishopEndgame', 'advancedPawn',
]
const MIN_RATING = 400
const MAX_RATING = 2000
const BAND = 100
const PER_THEME = Number(process.env.PER_THEME ?? 1200)
const PER_BAND = Math.ceil(PER_THEME / ((MAX_RATING - MIN_RATING) / BAND))

const input = process.argv[2] ? createReadStream(process.argv[2]) : process.stdin
const strict = !process.argv[2] // volle Datenbank: nur beliebte, oft gespielte Puzzles
const buckets = new Map(THEMES.map((t) => [t, new Map()]))
let header = null
let total = 0

for await (const line of createInterface({ input, crlfDelay: Infinity })) {
  if (!header) {
    header = line.split(',')
    continue
  }
  const cols = line.split(',')
  const row = Object.fromEntries(header.map((h, i) => [h, cols[i]]))
  const rating = Number(row.Rating)
  if (!(rating >= MIN_RATING && rating < MAX_RATING)) continue
  if (strict && (Number(row.Popularity) < 85 || Number(row.NbPlays) < 1000)) continue
  const themes = row.Themes.split(' ')
  const band = Math.floor((rating - MIN_RATING) / BAND)
  const compact = [row.PuzzleId, row.FEN, row.Moves, rating, row.Themes]
  for (const t of themes) {
    const b = buckets.get(t)
    if (!b) continue
    const list = b.get(band) ?? []
    if (list.length < PER_BAND) {
      list.push(compact)
      b.set(band, list)
    }
  }
  total++
}

const outDir = join(process.cwd(), 'public', 'puzzles')
mkdirSync(outDir, { recursive: true })
const index = { generated: new Date().toISOString(), source: process.argv[2] ? 'sample' : 'lichess', themes: {} }
for (const [theme, bands] of buckets) {
  const all = [...bands.values()].flat().sort((a, b) => a[3] - b[3])
  writeFileSync(join(outDir, `${theme}.json`), JSON.stringify(all))
  index.themes[theme] = all.length
}
writeFileSync(join(outDir, 'index.json'), JSON.stringify(index, null, 1))
console.log(`Puzzles: ${total} gelesen,`, Object.entries(index.themes).map(([k, v]) => `${k}=${v}`).join(' '))
