// UCI-Protokoll: Befehle an Stockfish senden und Antworten auswerten.
// Unabhängig vom Transport, damit es im Browser (Web Worker) und in Tests (Node) gleich läuft.
import type { Score } from './winprob'

export interface Evaluation {
  /** Bewertung aus Sicht der Seite am Zug */
  score: Score
  /** Bester Zug im UCI-Format, z. B. "e2e4", oder null ohne legale Züge */
  bestMove: string | null
  /** Hauptvariante im UCI-Format */
  pv: string[]
  depth: number
  /** Bewertung des zweitbesten Zuges (nur bei multiPv 2), aus Sicht der Seite am Zug */
  second?: { score: Score; move: string | null }
  /** Alle Varianten bei multiPv > 1, sortiert, Bewertung aus Sicht der Seite am Zug */
  lines?: { score: Score; pv: string[]; depth: number }[]
}

export interface ChessEngine {
  evaluate(fen: string, depth: number, multiPv?: number): Promise<Evaluation>
  terminate(): void
}

export interface UciTransport {
  send(command: string): void
  onLine(listener: (line: string) => void): void
  terminate(): void
}

/** Liest Bewertung, Tiefe und Variante aus einer "info"-Zeile (nur multipv 1). */
export function parseInfo(line: string): { score: Score; depth: number; pv: string[]; multipv: number } | null {
  if (!line.startsWith('info ') || !line.includes(' score ')) return null
  const multipv = Number(/\bmultipv (\d+)/.exec(line)?.[1] ?? 1)
  if (/\b(lowerbound|upperbound)\b/.test(line)) return null
  const depth = Number(/\bdepth (\d+)/.exec(line)?.[1] ?? 0)
  const cp = /\bscore cp (-?\d+)/.exec(line)
  const mate = /\bscore mate (-?\d+)/.exec(line)
  const pvMatch = / pv (.+)$/.exec(line)
  const pv = pvMatch ? pvMatch[1].trim().split(/\s+/) : []
  if (cp) return { score: { cp: Number(cp[1]) }, depth, pv, multipv }
  if (mate) return { score: { mate: Number(mate[1]) }, depth, pv, multipv }
  return null
}

/**
 * Stellt eine Warteschlange über einen UCI-Transport bereit: immer nur eine Suche gleichzeitig.
 */
export class UciEngine implements ChessEngine {
  private queue: Promise<unknown> = Promise.resolve()
  private listener: ((line: string) => void) | null = null
  private ready: Promise<void>
  private multiPv = 1

  private transport: UciTransport

  constructor(transport: UciTransport) {
    this.transport = transport
    transport.onLine((line) => this.listener?.(line))
    this.ready = this.waitFor('uciok', () => transport.send('uci')).then(() =>
      this.waitFor('readyok', () => transport.send('isready')),
    )
  }

  private waitFor(token: string, start: () => void): Promise<void> {
    return new Promise((resolve) => {
      this.listener = (line) => {
        if (line.startsWith(token)) {
          this.listener = null
          resolve()
        }
      }
      start()
    })
  }

  evaluate(fen: string, depth: number, multiPv = 1): Promise<Evaluation> {
    const run = async (): Promise<Evaluation> => {
      await this.ready
      if (multiPv !== this.multiPv) {
        this.transport.send(`setoption name MultiPV value ${multiPv}`)
        this.multiPv = multiPv
      }
      return new Promise<Evaluation>((resolve) => {
        let last: { score: Score; depth: number; pv: string[] } = { score: { cp: 0 }, depth: 0, pv: [] }
        let second: { score: Score; move: string | null } | undefined
        const lines: { score: Score; pv: string[]; depth: number }[] = []
        this.listener = (line) => {
          const info = parseInfo(line)
          if (info) lines[info.multipv - 1] = { score: info.score, pv: info.pv, depth: info.depth }
          if (info?.multipv === 1) last = info
          else if (info?.multipv === 2) second = { score: info.score, move: info.pv[0] ?? null }
          if (line.startsWith('bestmove')) {
            this.listener = null
            const move = line.split(/\s+/)[1]
            resolve({
              score: last.score,
              bestMove: move && move !== '(none)' ? move : null,
              pv: last.pv,
              depth: last.depth,
              second,
              lines: lines.filter(Boolean),
            })
          }
        }
        this.transport.send(`position fen ${fen}`)
        this.transport.send(`go depth ${depth}`)
      })
    }
    const result = this.queue.then(run, run)
    this.queue = result.catch(() => undefined)
    return result
  }

  terminate(): void {
    this.transport.terminate()
  }
}

/** Stockfish als Web Worker im Browser. */
export function createBrowserEngine(url = `${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`): ChessEngine {
  const worker = new Worker(url)
  return new UciEngine({
    send: (c) => worker.postMessage(c),
    onLine: (l) => {
      worker.onmessage = (ev: MessageEvent) => l(String(ev.data))
    },
    terminate: () => worker.terminate(),
  })
}
