// Bausteine einer Lektion. Jede Lektion besteht aus kurzen Schritten, fast immer mit Zug auf dem Brett.
import type { Arrow } from '../components/Board'
import type { Goal } from '../lib/goals'

export type Step =
  | { kind: 'info'; text: string; fen?: string; arrows?: Arrow[]; orientation?: 'white' | 'black' }
  | {
      kind: 'line'
      text: string
      fen: string
      /** UCI-Züge, beginnend mit dem Zug der Seite am Zug */
      line: string[]
      /** Farbe des Lernenden (Standard: Seite am Zug) */
      color?: 'white' | 'black'
      alternatives?: Record<number, string[]>
      success: string
      hint?: string
    }
  | { kind: 'choice'; text: string; fen?: string; arrows?: Arrow[]; orientation?: 'white' | 'black'; options: { text: string; correct: boolean; explain: string }[] }
  | {
      kind: 'squares'
      text: string
      fen: string
      orientation?: 'white' | 'black'
      /** Erwartete Felder; bei "hanging:w" werden sie automatisch berechnet */
      answer: string[] | 'hanging:w' | 'hanging:b'
      success: string
    }
  | { kind: 'play'; text: string; fen: string; goal: Goal; maxMoves: number; success: string; depth?: number }
  | { kind: 'puzzles'; text: string; theme: string; count: number }

export type Category = 'denken' | 'taktik' | 'matt' | 'endspiel' | 'strategie' | 'eroeffnung'

export interface Lesson {
  id: string
  title: string
  category: Category
  summary: string
  /** Ungefähres Rating, ab dem die Lektion passt */
  level: number
  steps: Step[]
}

export const CATEGORY_NAMES: Record<Category, string> = {
  denken: 'Denkweise',
  taktik: 'Taktik',
  matt: 'Mattführung',
  endspiel: 'Endspiel',
  strategie: 'Strategie',
  eroeffnung: 'Eröffnung',
}
