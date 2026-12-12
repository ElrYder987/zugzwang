// Kopiert die Stockfish-Engine (Lite, single-threaded) nach public/engine,
// damit sie als Web Worker ohne spezielle Server-Header geladen werden kann.
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const pkgDir = dirname(require.resolve('stockfish/package.json'))
const outDir = join(process.cwd(), 'public', 'engine')
mkdirSync(outDir, { recursive: true })
for (const file of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  copyFileSync(join(pkgDir, 'bin', file), join(outDir, file))
}
console.log('Stockfish nach public/engine kopiert')
