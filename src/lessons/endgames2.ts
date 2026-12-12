// Endspiel-Grundlagen für 600 bis 1000: König aktivieren und Freibauern laufen lassen.
// Stellungen und Lösungszüge werden wie alle Lektionen in den Tests mit Stockfish geprüft.
import type { Lesson } from './types'

export const ENDGAME_LESSONS: Lesson[] = [
  {
    id: 'koenig-aktiv',
    title: 'Der König greift mit an',
    category: 'endspiel',
    level: 600,
    summary: 'Im Endspiel ist der König eine starke Figur. Er gehört in die Mitte und vor die eigenen Bauern.',
    steps: [
      {
        kind: 'info',
        text: 'Im Mittelspiel versteckst du den König. Sind die Damen getauscht, ist er plötzlich eine **Angriffsfigur**: Er schützt Bauern, schlägt gegnerische Bauern und führt den eigenen Bauern nach vorn.\n\nFaustregel: Sobald die Damen weg sind, geht der König Richtung Mitte.',
      },
      {
        kind: 'choice',
        text: 'Die Damen sind getauscht, es stehen nur noch Bauern und je ein Turm. Was ist jetzt meistens der beste Plan?',
        options: [
          { text: 'König Richtung Mitte führen', correct: true, explain: 'Genau. Der König ist jetzt eine wertvolle Figur und kein Ziel mehr.' },
          { text: 'König in der Ecke lassen, dort ist er sicher', correct: false, explain: 'Ohne Damen droht selten Matt. In der Ecke fehlt dir der König als Kämpfer.' },
          { text: 'Erst alle Bauern nach vorn schieben', correct: false, explain: 'Bauern ohne Schutz gehen verloren. Der König sollte sie begleiten.' },
        ],
      },
      {
        kind: 'line',
        text: 'Weiß am Zug. Führe den König vor den Bauern, nicht den Bauern zuerst.',
        fen: '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1',
        line: ['e3e4'],
        alternatives: { 0: ['e3d4', 'e3f4'] },
        hint: 'Der König geht vor, der Bauer folgt später.',
        success: 'Richtig. Der König steht vor seinem Bauern und hält den schwarzen König auf Abstand.',
      },
      {
        kind: 'play',
        text: 'Der König steht schon vor dem Bauern. Wandle den Bauern jetzt um.',
        fen: '3k4/8/3K4/3P4/8/8/8/8 w - - 0 1',
        goal: 'promote',
        maxMoves: 12,
        success: 'Geschafft. Mit dem König vor dem Bauern auf der 6. Reihe ist das immer gewonnen.',
      },
    ],
  },
  {
    id: 'freibauer',
    title: 'Freibauern müssen laufen',
    category: 'endspiel',
    level: 750,
    summary: 'Ein Bauer ohne gegnerische Bauern vor sich ist eine Waffe. Mit der Quadratregel weißt du, wann er durchläuft.',
    steps: [
      {
        kind: 'info',
        text: 'Ein **Freibauer** hat keine gegnerischen Bauern mehr vor sich oder auf den Nachbarlinien. Er kann nur noch von Figuren gestoppt werden.\n\nDarum heißt es: Freibauern müssen laufen. Jeder Schritt nach vorn bindet gegnerische Figuren.',
      },
      {
        kind: 'line',
        text: 'Weiß am Zug. Der schwarze König ist weit weg. Was gewinnt sofort?',
        fen: '8/8/8/7k/8/1P6/8/6K1 w - - 0 1',
        line: ['b3b4'],
        hint: 'Zieh ein gedachtes Quadrat vom Bauern bis zur letzten Reihe. Steht der König draußen?',
        success: 'Das Quadrat des Bauern auf b4 reicht von b4 bis f8. Der König auf h5 kommt mit einem Zug nicht hinein und holt den Bauern nicht mehr ein.',
      },
      {
        kind: 'choice',
        text: 'Du hast einen Freibauern und einen Turm. Wo steht der Turm am besten?',
        options: [
          { text: 'Hinter dem eigenen Freibauern', correct: true, explain: 'Richtig. Je weiter der Bauer läuft, desto mehr Felder deckt der Turm dahinter. Das ist die Tarrasch-Regel.' },
          { text: 'Vor dem Freibauern', correct: false, explain: 'Dort blockiert der Turm den eigenen Bauern und wird selbst passiv.' },
          { text: 'Neben dem Freibauern', correct: false, explain: 'Von der Seite schützt der Turm den Bauern nur auf einem Feld. Hinter dem Bauern wirkt er über die ganze Linie.' },
        ],
      },
      { kind: 'puzzles', text: 'Jetzt in echten Partien: Bauern zur Dame führen.', theme: 'advancedPawn', count: 4 },
    ],
  },
]
