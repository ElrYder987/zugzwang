// Endspiel-Grundlagen für 600 bis 1000: König aktivieren und Freibauern laufen lassen.
// Stellungen und Lösungszüge werden wie alle Lektionen in den Tests mit Stockfish geprüft.
import type { Lesson } from './types'

export const ENDGAME_LESSONS: Lesson[] = [
  {
    id: 'koenig-aktiv',
    title: 'Der King greift mit an',
    category: 'endspiel',
    level: 600,
    summary: 'Im Endspiel ist der King eine starke Figur. Er gehört in die Mitte und vor die eigenen Pawns.',
    steps: [
      {
        kind: 'info',
        text: 'Im Mittelspiel versteckst du den King. Sind die Queens getauscht, ist er plötzlich eine **Angriffsfigur**: Er schützt Pawns, schlägt gegnerische Pawns und führt den eigenen Pawn nach vorn.\n\nFaustregel: Sobald die Queens weg sind, geht der King Richtung Mitte.',
      },
      {
        kind: 'choice',
        text: 'Die Queens sind getauscht, es stehen nur noch Pawns und je ein Rook. Was ist jetzt meistens der beste Plan?',
        options: [
          { text: 'King Richtung Mitte führen', correct: true, explain: 'Genau. Der King ist jetzt eine wertvolle Figur und kein Ziel mehr.' },
          { text: 'King in der Ecke lassen, dort ist er sicher', correct: false, explain: 'Ohne Queens droht selten Checkmate. In der Ecke fehlt dir der King als Kämpfer.' },
          { text: 'Erst alle Pawns nach vorn schieben', correct: false, explain: 'Pawns ohne Schutz gehen verloren. Der King sollte sie begleiten.' },
        ],
      },
      {
        kind: 'line',
        text: 'Weiß am Zug. Führe den King vor den Pawn, nicht den Pawn zuerst.',
        fen: '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1',
        line: ['e3e4'],
        alternatives: { 0: ['e3d4', 'e3f4'] },
        hint: 'Der King geht vor, der Pawn folgt später.',
        success: 'Richtig. Der King steht vor seinem Pawn und hält den schwarzen King auf Abstand.',
      },
      {
        kind: 'play',
        text: 'Der King steht schon vor dem Pawn. Wandle den Pawn jetzt um.',
        fen: '3k4/8/3K4/3P4/8/8/8/8 w - - 0 1',
        goal: 'promote',
        maxMoves: 12,
        success: 'Geschafft. Mit dem King vor dem Pawn auf der 6. Reihe ist das immer gewonnen.',
      },
    ],
  },
  {
    id: 'freibauer',
    title: 'Passed Pawns müssen laufen',
    category: 'endspiel',
    level: 750,
    summary: 'Ein Pawn ohne gegnerische Pawns vor sich ist eine Waffe. Mit der Quadratregel weißt du, wann er durchläuft.',
    steps: [
      {
        kind: 'info',
        text: 'Ein **Passed Pawn** hat keine gegnerischen Pawns mehr vor sich oder auf den Nachbarlinien. Er kann nur noch von Figuren gestoppt werden.\n\nDarum heißt es: Passed Pawns müssen laufen. Jeder Schritt nach vorn bindet gegnerische Figuren.',
      },
      {
        kind: 'line',
        text: 'Weiß am Zug. Der schwarze King ist weit weg. Was gewinnt sofort?',
        fen: '8/8/8/7k/8/1P6/8/6K1 w - - 0 1',
        line: ['b3b4'],
        hint: 'Zieh ein gedachtes Quadrat vom Pawn bis zur letzten Reihe. Steht der King draußen?',
        success: 'Das Quadrat des Pawns auf b4 reicht von b4 bis f8. Der King auf h5 kommt mit einem Zug nicht hinein und holt den Pawn nicht mehr ein.',
      },
      {
        kind: 'choice',
        text: 'Du hast einen Passed Pawn und einen Rook. Wo steht der Rook am besten?',
        options: [
          { text: 'Hinter dem eigenen Passed Pawn', correct: true, explain: 'Richtig. Je weiter der Pawn läuft, desto mehr Felder deckt der Rook dahinter. Das ist die Tarrasch-Regel.' },
          { text: 'Vor dem Passed Pawn', correct: false, explain: 'Dort blockiert der Rook den eigenen Pawn und wird selbst passiv.' },
          { text: 'Neben dem Passed Pawn', correct: false, explain: 'Von der Seite schützt der Rook den Pawn nur auf einem Feld. Hinter dem Pawn wirkt er über die ganze Linie.' },
        ],
      },
      { kind: 'puzzles', text: 'Jetzt in echten Partien: Pawns zur Queen führen.', theme: 'advancedPawn', count: 4 },
    ],
  },
]
