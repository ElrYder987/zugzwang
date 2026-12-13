// Weitere Lektionen: Mattmuster, Strategie und Rechnen. Stellungen werden wie alle anderen in den Tests geprüft.
import type { Lesson } from './types'

export const MORE_LESSONS: Lesson[] = [
  {
    id: 'ersticktes-matt',
    title: 'Smothered Mate',
    category: 'matt',
    level: 700,
    summary: 'Der King wird von den eigenen Figuren eingesperrt, ein Knight gibt Checkmate.',
    steps: [
      {
        kind: 'info',
        text: 'Beim **Smothered Mate** kann der King nicht fliehen, weil eigene Figuren ihm alle Felder versperren. Dann reicht ein einziger Knight.\n\nTypisch: King auf h8, Rook auf g8, Pawns auf g7 und h7. Der Knight springt nach f7.',
      },
      {
        kind: 'line',
        text: 'Weiß am Zug. Der schwarze King ist eingesperrt. Gib Checkmate.',
        fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
        line: ['g5f7'],
        hint: 'Welcher Knight-Zug gibt Check auf h8?',
        success: 'Checkmate! Kein Fluchtfeld, und nichts kann den Knight schlagen.',
      },
      {
        kind: 'line',
        text: 'Das berühmte **Philidors Vermächtnis**: Erst opferst du die Queen, damit der Rook sein eigenes Fluchtfeld zustellt.',
        fen: 'r4r1k/6pp/7N/8/2Q5/8/5PPP/6K1 w - - 0 1',
        line: ['c4g8', 'f8g8', 'h6f7'],
        hint: 'Die Queen auf g8 ist durch den Knight gedeckt. Der King kann sie nicht nehmen.',
        success: 'Wunderschön: Der Rook musste auf g8 schlagen und hat damit den King eingemauert.',
      },
      { kind: 'puzzles', text: 'Jetzt in echten Partien:', theme: 'smotheredMate', count: 4 },
    ],
  },
  {
    id: 'mattmuster-turm-springer',
    title: 'Arabian Mate und Anastasia’s Mate',
    category: 'matt',
    level: 800,
    summary: 'Rook und Knight arbeiten am Brettrand zusammen.',
    steps: [
      {
        kind: 'info',
        text: 'Rook und Knight sind ein starkes Team am Rand.\n\n**Arabian Mate:** Der Knight deckt das Mate-Feld des Rooks und ein Fluchtfeld.\n\n**Anastasia’s Mate:** Ein Knight auf e7 nimmt dem King auf h7 die Felder g6 und g8, der Rook gibt auf der h-Linie Checkmate.',
      },
      {
        kind: 'line',
        text: 'Arabian Mate: Weiß am Zug.',
        fen: '7k/1R6/5N2/8/8/8/8/6K1 w - - 0 1',
        line: ['b7h7'],
        hint: 'Der Knight auf f6 deckt h7.',
        success: 'Checkmate. Der Knight deckt den Rook und das Feld g8, der Rook das Feld g7.',
      },
      {
        kind: 'line',
        text: 'Anastasia’s Mate: Weiß am Zug.',
        fen: '8/4Nppk/8/8/8/8/PP6/K3R3 w - - 0 1',
        line: ['e1h1'],
        hint: 'Der Rook braucht eine offene Linie zum King.',
        success: 'Checkmate. g6 und g8 sind vom Knight gedeckt, g7 vom eigenen Pawn versperrt.',
      },
      { kind: 'puzzles', text: 'Arabian Mate in echten Partien:', theme: 'arabianMate', count: 3 },
      { kind: 'puzzles', text: 'Anastasia’s Mate in echten Partien:', theme: 'anastasiaMate', count: 3 },
    ],
  },
  {
    id: 'aktive-figuren',
    title: 'Aktive Figuren',
    category: 'strategie',
    level: 700,
    summary: 'Wenn keine Taktik da ist: Verbessere deine schlechteste Figur.',
    steps: [
      {
        kind: 'info',
        text: 'Wenn es keine Taktik gibt, fragst du: **Welche meiner Figuren steht am schlechtesten?** Die verbesserst du.\n\nEine Figur ist gut, wenn sie viele Felder kontrolliert, im Zentrum steht oder etwas angreift. Schlecht ist sie am Rand, hinter eigenen Pawns oder ohne Aufgabe.',
      },
      {
        kind: 'choice',
        text: 'Welche weiße Figur steht hier am schlechtesten?',
        fen: '2r2rk1/pp3ppp/2n1p3/3p4/3P4/2PB1N2/PP3PPP/N1R2RK1 w - - 0 1',
        options: [
          { text: 'Der Knight auf a1', correct: true, explain: 'Er kontrolliert nur zwei Felder und ist weit weg vom Geschehen. Plan: über c2 und e3 oder b3 und c5 ins Spiel.' },
          { text: 'Der Bishop auf d3', correct: false, explain: 'Der Bishop zielt auf h7 und steht aktiv.' },
          { text: 'Der Knight auf f3', correct: false, explain: 'Er steht zentral, deckt d4 und kann nach e5.' },
        ],
      },
      {
        kind: 'choice',
        text: 'Wohin gehört ein Knight am liebsten?',
        options: [
          { text: 'Auf ein Feld im Zentrum, wo ihn kein Pawn vertreiben kann', correct: true, explain: 'So ein Feld heißt Vorposten. Ein Knight dort ist oft stärker als ein Rook.' },
          { text: 'In eine Ecke, wo er sicher ist', correct: false, explain: '„Knight am Rand bringt Kummer und Schand.“ In der Ecke kontrolliert er nur zwei Felder.' },
          { text: 'Möglichst weit vorne beim gegnerischen King, egal wie', correct: false, explain: 'Vorne ist gut, aber nur, wenn er dort nicht sofort vertrieben oder abgeschnitten wird.' },
        ],
      },
      {
        kind: 'line',
        text: 'Die d-Linie ist offen. Bring einen Rook auf die offene Linie, bevor Schwarz sie allein beherrscht.',
        fen: '3r2k1/pp3ppp/2p5/8/8/2P5/PP3PPP/R4RK1 w - - 0 1',
        line: ['f1d1'],
        alternatives: { 0: ['a1d1'] },
        hint: 'Rooks gehören auf offene Linien.',
        success: 'Richtig. Rooks gehören auf offene Linien, dort können sie eindringen.',
      },
    ],
  },
  {
    id: 'bauernstruktur',
    title: 'Pawn-Struktur',
    category: 'strategie',
    level: 800,
    summary: 'Isolierte, doppelte und freie Pawns erkennen und nutzen.',
    steps: [
      {
        kind: 'info',
        text: 'Pawns können nicht zurück. Darum bleiben Schwächen in der Struktur lange bestehen:\n\n**Isolierter Pawn:** kein eigener Pawn auf den Nachbarlinien. Er muss von Figuren gedeckt werden.\n\n**Doubled Pawn:** zwei Pawns auf einer Linie. Sie decken sich nicht gegenseitig.\n\n**Passed Pawn:** kein gegnerischer Pawn kann ihn mehr aufhalten. „Passed Pawns müssen laufen.“',
      },
      {
        kind: 'squares',
        text: 'Klicke den **isolierten** weißen Pawn an.',
        fen: '6k1/pp3ppp/4p3/8/3P4/8/PP3PPP/6K1 w - - 0 1',
        answer: ['d4'],
        success: 'Genau. Auf c- und e-Linie gibt es keine weißen Pawns, d4 steht allein.',
      },
      {
        kind: 'squares',
        text: 'Weiß hat einen **Passed Pawn**. Klicke ihn an.',
        fen: '6k1/5ppp/8/1P6/8/8/5PPP/6K1 w - - 0 1',
        answer: ['b5'],
        success: 'Richtig. Kein schwarzer Pawn auf a-, b- oder c-Linie kann ihn aufhalten.',
      },
      {
        kind: 'line',
        text: 'Passed Pawns müssen laufen! Weiß am Zug.',
        fen: '6k1/5ppp/8/1P6/8/8/5PPP/6K1 w - - 0 1',
        line: ['b5b6'],
        hint: 'Der schwarze King ist zu weit weg.',
        success: 'Genau. Der King auf g8 kommt nicht mehr rechtzeitig: Prüf es mit der Quadratregel.',
      },
      {
        kind: 'choice',
        text: 'Du kannst einen Pawn so schlagen, dass der Gegner einen Doubled Pawn bekommt. Warum ist das oft gut?',
        options: [
          { text: 'Doubled Pawns decken sich nicht gegenseitig und sind im Endspiel schwach', correct: true, explain: 'Genau. Und sie kontrollieren weniger Felder als zwei Pawns auf verschiedenen Linien.' },
          { text: 'Doubled Pawns können nicht ziehen', correct: false, explain: 'Sie können ziehen, nur der hintere ist blockiert, solange der vordere davor steht.' },
          { text: 'Weil man dadurch sofort Material gewinnt', correct: false, explain: 'Es ist ein langfristiger Vorteil, kein Materialgewinn.' },
        ],
      },
    ],
  },
  {
    id: 'koenigssicherheit',
    title: 'King-Sicherheit',
    category: 'strategie',
    level: 700,
    summary: 'Die Pawns vor dem King sind sein Schutzschild.',
    steps: [
      {
        kind: 'info',
        text: 'Nach dem Castling schützen die Pawns f2, g2 und h2 deinen King. Jeder Zug mit ihnen schafft Löcher, in die gegnerische Figuren springen.\n\nAusnahme: **Luft schaffen** mit h3 (oder ...h6), damit kein Back Rank Mate droht. Das lohnt sich oft, wenn die Minor Pieces entwickelt sind.',
      },
      {
        kind: 'choice',
        text: 'Weiß steht solide. Welcher Zug ist ein unnötiges Risiko?',
        fen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7',
        options: [
          { text: 'g4', correct: true, explain: 'Der Pawn-Zug reißt den Schutzschild auf: f3, h3 und die Diagonale zum King werden schwach.' },
          { text: 'h3', correct: false, explain: 'Ein nützlicher Luftzug, er verhindert ...Bg4 und Back Rank Mates.' },
          { text: 'Nbd2', correct: false, explain: 'Normale Entwicklung, ganz ohne Risiko.' },
        ],
      },
      {
        kind: 'choice',
        text: 'Der Gegner hat beide Rooks auf der Back Rank, dein King steht auf g1 mit Pawns f2, g2, h2 und dein Rook hat die Back Rank verlassen. Was fehlt dir?',
        options: [
          { text: 'Ein Fluchtfeld für den King, zum Beispiel durch h3', correct: true, explain: 'Genau, sonst droht Back Rank Mate mit einem einzigen Rook-Check.' },
          { text: 'Nichts, der King steht nach dem Castling immer sicher', correct: false, explain: 'Die Back Rank ist eine der häufigsten Mate-Fallen unter 1200.' },
          { text: 'Die Queen muss neben den King', correct: false, explain: 'Die Queen gehört ins Spiel. Ein Luftloch löst das Problem billiger.' },
        ],
      },
      { kind: 'puzzles', text: 'Bestrafe ungeschützte Kings:', theme: 'exposedKing', count: 4 },
    ],
  },
  {
    id: 'zwischenzug',
    title: 'Der Zwischenzug',
    category: 'taktik',
    level: 900,
    summary: 'Nicht automatisch zurückschlagen: Erst schauen, ob es etwas Stärkeres gibt.',
    steps: [
      {
        kind: 'info',
        text: 'Wenn der Gegner etwas schlägt, nimmst du fast automatisch zurück. Starke Spieler fragen vorher: **Gibt es einen Zug, den der Gegner unbedingt beantworten muss?** Ein Check oder eine große Drohung zuerst, und erst dann zurückschlagen.',
      },
      { kind: 'puzzles', text: 'Finde den Zwischenzug:', theme: 'intermezzo', count: 5 },
    ],
  },
  {
    id: 'verteidiger-schlagen',
    title: 'Den Verteidiger beseitigen',
    category: 'taktik',
    level: 900,
    summary: 'Schlag die Figur, die alles zusammenhält.',
    steps: [
      {
        kind: 'info',
        text: 'Oft deckt eine einzige gegnerische Figur ein wichtiges Feld oder eine andere Figur. Schlägst oder vertreibst du diesen **Verteidiger**, bricht die Stellung zusammen. Frage: Was deckt die Figur, die ich angreifen will?',
      },
      { kind: 'puzzles', text: 'Beseitige den Verteidiger:', theme: 'capturingDefender', count: 5 },
      { kind: 'puzzles', text: 'Verwandt: Deflection.', theme: 'deflection', count: 4 },
    ],
  },
]
