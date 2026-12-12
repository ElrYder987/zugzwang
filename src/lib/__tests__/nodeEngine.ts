// Stockfish in Node für Integrationstests.
import { createRequire } from 'node:module'
import { UciEngine, type ChessEngine } from '../uci'

export function createNodeEngine(): ChessEngine {
  const require = createRequire(import.meta.url)
  const init = require('stockfish') as (flavor: string, cb: (l: string) => void) => {
    processCommand: (c: string) => void
    terminate: () => void
  }
  let listener: (l: string) => void = () => {}
  const pending: string[] = []
  let ready = false
  const engine = init('lite-single', (line) => listener(line))
  const send = (c: string) => {
    if (!ready) {
      pending.push(c)
      return
    }
    engine.processCommand(c)
  }
  // Die WASM-Datei lädt asynchron: Befehle puffern, bis processCommand funktioniert.
  const tryStart = () => {
    try {
      engine.processCommand('isready')
      ready = true
      for (const c of pending.splice(0)) engine.processCommand(c)
    } catch {
      setTimeout(tryStart, 50)
    }
  }
  setTimeout(tryStart, 50)
  return new UciEngine({
    send,
    onLine: (l) => {
      listener = l
    },
    terminate: () => engine.terminate?.(),
  })
}
