// Spielt eine feste Zugfolge: der Nutzer muss seine Züge finden, der Gegner antwortet automatisch.
// Genutzt für Puzzles, Lektionen und Eröffnungen.
import { signalWrong } from '../lib/progress'
import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { playUci } from '../lib/analyze'
import { Board, type Arrow } from './Board'
import { hintFor, type Hint, type HintLevel } from '../lib/hint'

export interface LineResult {
  solved: boolean
  /** Ohne Fehlversuch und ohne Lösung anzeigen */
  clean: boolean
  mistakes: number
}

interface Props {
  fen: string
  /** Alle Züge der Linie im UCI-Format */
  line: string[]
  /** Farbe des Nutzers */
  color: 'white' | 'black'
  /** Jedes Matt als Lösung akzeptieren (wie bei Lichess-Puzzles) */
  acceptAnyMate?: boolean
  /** Weitere erlaubte Alternativen je Halbzug-Index */
  alternatives?: Record<number, string[]>
  onResult: (r: LineResult) => void
  /** Wird nach einem falschen Zug aufgerufen, z. B. um einen Hinweis zu zeigen */
  onWrong?: (uci: string, expected: string, ply: number, fen: string) => void
  onProgress?: (ply: number) => void
  revealSignal?: number
  /** Tipp: markiert die Figur, die ziehen soll, und meldet den Tipptext */
  hintSignal?: number
  onHint?: (h: Hint | null) => void
  /** Lernmodus: der erwartete Zug wird immer als Pfeil gezeigt */
  guide?: boolean
}

export function LineTrainer({ fen, line, color, acceptAnyMate, alternatives, onResult, onWrong, onProgress, revealSignal, hintSignal, onHint, guide }: Props) {
  const turnColor = new Chess(fen).turn() === 'w' ? 'white' : 'black'
  const firstIsOpponent = turnColor !== color
  const [ply, setPly] = useState(0)
  const [pos, setPos] = useState(fen)
  const [last, setLast] = useState<[string, string] | null>(null)
  const [flashing, setFlashing] = useState(false)
  const [wrongArrow, setWrongArrow] = useState<Arrow | null>(null)
  const [hintArrow, setHintArrow] = useState<Arrow | null>(null)
  const [done, setDone] = useState(false)
  const mistakes = useRef(0)
  const revealed = useRef(false)
  const hinted = useRef(false)
  // Tipp-Stufe für den aktuellen Halbzug: erster Druck Motiv, zweiter Druck Figur
  // Signale zählen nur, wenn sie sich nach dem Mount ändern. Sonst zeigt eine neue Aufgabe
  // sofort die Lösung, weil der Zähler der vorigen Aufgabe noch über 0 steht.
  const revealBase = useRef(revealSignal)
  const hintBase = useRef(hintSignal)
  const hintStage = useRef<{ ply: number; level: number }>({ ply: -1, level: 0 })
  const timer = useRef<number | undefined>(undefined)

  const apply = (from: string, uci: string) => {
    const next = playUci(from, uci)
    if (!next) return from
    setLast([uci.slice(0, 2), uci.slice(2, 4)])
    return next.after
  }

  // Gegnerzug automatisch ausführen
  useEffect(() => {
    if (done || ply >= line.length) return
    const isOpp = (ply % 2 === 0) === firstIsOpponent
    if (!isOpp) return
    timer.current = window.setTimeout(() => {
      setPos((p) => apply(p, line[ply]))
      setPly(ply + 1)
      onProgress?.(ply + 1)
    }, ply === 0 ? 500 : 450)
    return () => window.clearTimeout(timer.current)
  }, [ply, done]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!done && ply >= line.length && line.length) {
      setDone(true)
      onResult({ solved: !revealed.current, clean: mistakes.current === 0 && !revealed.current && !hinted.current, mistakes: mistakes.current })
    }
  }, [ply, done]) // eslint-disable-line react-hooks/exhaustive-deps

  // Lösung zeigen: Pfeil auf den erwarteten Zug, danach automatisch weiter
  useEffect(() => {
    if (!revealSignal || revealSignal === revealBase.current || done || ply >= line.length) return
    revealed.current = true
    const uci = line[ply]
    setHintArrow({ from: uci.slice(0, 2), to: uci.slice(2, 4), color: 'green' })
  }, [revealSignal]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!hintSignal || hintSignal === hintBase.current || done || ply >= line.length) return
    hinted.current = true
    const level = (hintStage.current.ply === ply ? Math.min(hintStage.current.level + 1, 2) : 1) as HintLevel
    hintStage.current = { ply, level }
    const h = hintFor(pos, line[ply], level)
    setHintArrow(h && level === 2 ? { from: h.square, to: h.square, color: 'green' } : null)
    onHint?.(h)
  }, [hintSignal]) // eslint-disable-line react-hooks/exhaustive-deps

  const onMove = (uci: string) => {
    const expected = line[ply]
    const ok =
      uci === expected ||
      alternatives?.[ply]?.includes(uci) ||
      (acceptAnyMate && ply === line.length - 1 && new Chess(playUci(pos, uci)?.after ?? pos).isCheckmate())
    // Ein anderes Checkmate löst die Aufgabe immer, auch wenn die Lösung länger gewesen wäre (wie auf Lichess).
    if (!ok && acceptAnyMate && new Chess(playUci(pos, uci)?.after ?? pos).isCheckmate()) {
      setWrongArrow(null)
      setHintArrow(null)
      onHint?.(null)
      setPos((p) => apply(p, uci))
      setPly(line.length)
      onProgress?.(line.length)
      return
    }
    if (ok) {
      setWrongArrow(null)
      setHintArrow(null)
      onHint?.(null)
      setPos((p) => apply(p, uci))
      setPly(ply + 1)
      onProgress?.(ply + 1)
      return
    }
    mistakes.current++
    signalWrong()
    onWrong?.(uci, expected, ply, pos)
    const after = playUci(pos, uci)?.after
    if (after) setPos(after)
    setWrongArrow({ from: uci.slice(0, 2), to: uci.slice(2, 4), color: 'red' })
    // Während der falsche Zug kurz stehen bleibt, ist der Gegner am Zug: Brett so lange sperren.
    setFlashing(true)
    window.setTimeout(() => {
      setPos(pos)
      setWrongArrow(null)
      setFlashing(false)
    }, 700)
  }

  const userTurn = !done && !flashing && ply < line.length && (ply % 2 === 0) !== firstIsOpponent
  const guideArrow: Arrow | null = guide && userTurn ? { from: line[ply].slice(0, 2), to: line[ply].slice(2, 4), color: 'blue' } : null
  const arrows = useMemo(() => [wrongArrow, hintArrow, guideArrow].filter((a): a is Arrow => !!a), [wrongArrow, hintArrow, guideArrow?.from, guideArrow?.to]) // eslint-disable-line react-hooks/exhaustive-deps
  return <Board fen={pos} orientation={color} interactive={userTurn} onMove={onMove} lastMove={last} arrows={arrows} />
}
