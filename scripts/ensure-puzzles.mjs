// Legt Puzzle-Dateien aus der kleinen Beispieldatei an, falls noch keine vorhanden sind (lokale Entwicklung).
import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
if (!existsSync('public/puzzles/index.json')) {
  execFileSync(process.execPath, ['scripts/build-puzzles.mjs', 'data/puzzles-sample.csv'], { stdio: 'inherit' })
}
