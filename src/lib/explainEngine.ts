// Erklärung eines falschen Puzzle-Zugs mit der Vordergrund-Engine.
import { playUci } from './analyze'
import { explainWrong } from './explain'
import { getEngine } from './pipeline'

export async function explainMove(fen: string, uci: string, expected: string, withHint = true): Promise<string> {
  const after = playUci(fen, uci)?.after
  try {
    const ev = after ? await getEngine().evaluate(after, 11) : null
    return explainWrong(fen, uci, ev, expected, withHint).text
  } catch {
    return explainWrong(fen, uci, null, expected, withHint).text
  }
}
