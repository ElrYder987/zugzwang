// Weitere Lektionen: Mattmuster, Strategie und Rechnen. Stellungen werden wie alle anderen in den Tests geprüft.
import type { Lesson } from './types'

export const MORE_LESSONS: Lesson[] = [
  {
    id: 'ersticktes-matt',
    title: 'Ersticktes Matt',
    category: 'matt',
    level: 700,
    summary: 'Der König wird von den eigenen Figuren eingesperrt, ein Springer setzt matt.',
    steps: [
      {
        kind: 'info',
        text: 'Beim **erstickten Matt** kann der König nicht fliehen, weil eigene Figuren ihm alle Felder versperren. Dann reicht ein einziger Springer.\n\nTypisch: König auf h8, Turm auf g8, Bauern auf g7 und h7. Der Springer springt nach f7.',
      },
      {
        kind: 'line',
        text: 'Weiß am Zug. Der schwarze König ist eingesperrt. Setze matt.',
        fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
        line: ['g5f7'],
        hint: 'Welcher Springerzug gibt Schach auf h8?',
        success: 'Matt! Kein Fluchtfeld, und nichts kann den Springer schlagen.',
      },
      {
        kind: 'line',
        text: 'Das berühmte **Philidors Vermächtnis**: Erst opferst du die Dame, damit der Turm sein eigenes Fluchtfeld zustellt.',
        fen: 'r4r1k/6pp/7N/8/2Q5/8/5PPP/6K1 w - - 0 1',
        line: ['c4g8', 'f8g8', 'h6f7'],
        hint: 'Die Dame auf g8 ist durch den Springer gedeckt. Der König kann sie nicht nehmen.',
        success: 'Wunderschön: Der Turm musste auf g8 schlagen und hat damit den König eingemauert.',
      },
      { kind: 'puzzles', text: 'Jetzt in echten Partien:', theme: 'smotheredMate', count: 4 },
    ],
  },
  {
    id: 'mattmuster-turm-springer',
    title: 'Arabisches und Anastasias Matt',
    category: 'matt',
    level: 800,
    summary: 'Turm und Springer arbeiten am Brettrand zusammen.',
    steps: [
      {
        kind: 'info',
        text: 'Turm und Springer sind ein starkes Team am Rand.\n\n**Arabisches Matt:** Der Springer deckt das Mattfeld des Turms und ein Fluchtfeld.\n\n**Anastasias Matt:** Ein Springer auf e7 nimmt dem König auf h7 die Felder g6 und g8, der Turm setzt auf der h-Linie matt.',
      },
      {
        kind: 'line',
        text: 'Arabisches Matt: Weiß am Zug.',
        fen: '7k/1R6/5N2/8/8/8/8/6K1 w - - 0 1',
        line: ['b7h7'],
        hint: 'Der Springer auf f6 deckt h7.',
        success: 'Matt. Der Springer deckt den Turm und das Feld g8, der Turm das Feld g7.',
      },
      {
        kind: 'line',
        text: 'Anastasias Matt: Weiß am Zug.',
        fen: '8/4Nppk/8/8/8/8/PP6/K3R3 w - - 0 1',
        line: ['e1h1'],
        hint: 'Der Turm braucht eine offene Linie zum König.',
        success: 'Matt. g6 und g8 sind vom Springer gedeckt, g7 vom eigenen Bauern versperrt.',
      },
      { kind: 'puzzles', text: 'Arabisches Matt in echten Partien:', theme: 'arabianMate', count: 3 },
      { kind: 'puzzles', text: 'Anastasias Matt in echten Partien:', theme: 'anastasiaMate', count: 3 },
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
        text: 'Wenn es keine Taktik gibt, fragst du: **Welche meiner Figuren steht am schlechtesten?** Die verbesserst du.\n\nEine Figur ist gut, wenn sie viele Felder kontrolliert, im Zentrum steht oder etwas angreift. Schlecht ist sie am Rand, hinter eigenen Bauern oder ohne Aufgabe.',
      },
      {
        kind: 'choice',
        text: 'Welche weiße Figur steht hier am schlechtesten?',
        fen: '2r2rk1/pp3ppp/2n1p3/3p4/3P4/2PB1N2/PP3PPP/N1R2RK1 w - - 0 1',
        options: [
          { text: 'Der Springer auf a1', correct: true, explain: 'Er kontrolliert nur zwei Felder und ist weit weg vom Geschehen. Plan: über c2 und e3 oder b3 und c5 ins Spiel.' },
          { text: 'Der Läufer auf d3', correct: false, explain: 'Der Läufer zielt auf h7 und steht aktiv.' },
          { text: 'Der Springer auf f3', correct: false, explain: 'Er steht zentral, deckt d4 und kann nach e5.' },
        ],
      },
      {
        kind: 'choice',
        text: 'Wohin gehört ein Springer am liebsten?',
        options: [
          { text: 'Auf ein Feld im Zentrum, wo ihn kein Bauer vertreiben kann', correct: true, explain: 'So ein Feld heißt Vorposten. Ein Springer dort ist oft stärker als ein Turm.' },
          { text: 'In eine Ecke, wo er sicher ist', correct: false, explain: '„Springer am Rand bringt Kummer und Schand.“ In der Ecke kontrolliert er nur zwei Felder.' },
          { text: 'Möglichst weit vorne beim gegnerischen König, egal wie', correct: false, explain: 'Vorne ist gut, aber nur, wenn er dort nicht sofort vertrieben oder abgeschnitten wird.' },
        ],
      },
      {
        kind: 'line',
        text: 'Die d-Linie ist offen. Bring einen Turm auf die offene Linie, bevor Schwarz sie allein beherrscht.',
        fen: '3r2k1/pp3ppp/2p5/8/8/2P5/PP3PPP/R4RK1 w - - 0 1',
        line: ['f1d1'],
        alternatives: { 0: ['a1d1'] },
        hint: 'Türme gehören auf offene Linien.',
        success: 'Richtig. Türme gehören auf offene Linien, dort können sie eindringen.',
      },
    ],
  },
  {
    id: 'bauernstruktur',
    title: 'Bauernstruktur',
    category: 'strategie',
    level: 800,
    summary: 'Isolierte, doppelte und freie Bauern erkennen und nutzen.',
    steps: [
      {
        kind: 'info',
        text: 'Bauern können nicht zurück. Darum bleiben Schwächen in der Struktur lange bestehen:\n\n**Isolierter Bauer:** kein eigener Bauer auf den Nachbarlinien. Er muss von Figuren gedeckt werden.\n\n**Doppelbauer:** zwei Bauern auf einer Linie. Sie decken sich nicht gegenseitig.\n\n**Freibauer:** kein gegnerischer Bauer kann ihn mehr aufhalten. „Freibauern müssen laufen.“',
      },
      {
        kind: 'squares',
        text: 'Klicke den **isolierten** weißen Bauern an.',
        fen: '6k1/pp3ppp/4p3/8/3P4/8/P4PPP/6K1 w - - 0 1',
        answer: ['d4'],
        success: 'Genau. Auf c- und e-Linie gibt es keine weißen Bauern, d4 steht allein.',
      },
      {
        kind: 'squares',
        text: 'Weiß hat einen **Freibauern**. Klicke ihn an.',
        fen: '6k1/5ppp/8/1P6/8/8/5PPP/6K1 w - - 0 1',
        answer: ['b5'],
        success: 'Richtig. Kein schwarzer Bauer auf a-, b- oder c-Linie kann ihn aufhalten.',
      },
      {
        kind: 'line',
        text: 'Freibauern müssen laufen! Weiß am Zug.',
        fen: '6k1/5ppp/8/1P6/8/8/5PPP/6K1 w - - 0 1',
        line: ['b5b6'],
        hint: 'Der schwarze König ist zu weit weg.',
        success: 'Genau. Der König auf g8 kommt nicht mehr rechtzeitig: Prüf es mit der Quadratregel.',
      },
      {
        kind: 'choice',
        text: 'Du kannst einen Bauern so schlagen, dass der Gegner einen Doppelbauern bekommt. Warum ist das oft gut?',
        options: [
          { text: 'Doppelbauern decken sich nicht gegenseitig und sind im Endspiel schwach', correct: true, explain: 'Genau. Und sie kontrollieren weniger Felder als zwei Bauern auf verschiedenen Linien.' },
          { text: 'Doppelbauern können nicht ziehen', correct: false, explain: 'Sie können ziehen, nur der hintere ist blockiert, solange der vordere davor steht.' },
          { text: 'Weil man dadurch sofort Material gewinnt', correct: false, explain: 'Es ist ein langfristiger Vorteil, kein Materialgewinn.' },
        ],
      },
    ],
  },
  {
    id: 'koenigssicherheit',
    title: 'Königssicherheit',
    category: 'strategie',
    level: 700,
    summary: 'Die Bauern vor dem König sind sein Schutzschild.',
    steps: [
      {
        kind: 'info',
        text: 'Nach der Rochade schützen die Bauern f2, g2 und h2 deinen König. Jeder Zug mit ihnen schafft Löcher, in die gegnerische Figuren springen.\n\nAusnahme: **Luft schaffen** mit h3 (oder ...h6), damit kein Grundreihenmatt droht. Das lohnt sich oft, wenn die Leichtfiguren entwickelt sind.',
      },
      {
        kind: 'choice',
        text: 'Weiß steht solide. Welcher Zug ist ein unnötiges Risiko?',
        fen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7',
        options: [
          { text: 'g4', correct: true, explain: 'Der Bauernzug reißt den Schutzschild auf: f3, h3 und die Diagonale zum König werden schwach.' },
          { text: 'h3', correct: false, explain: 'Ein nützlicher Luftzug, er verhindert ...Bg4 und Grundreihenmatts.' },
          { text: 'Nbd2', correct: false, explain: 'Normale Entwicklung, ganz ohne Risiko.' },
        ],
      },
      {
        kind: 'choice',
        text: 'Der Gegner hat beide Türme auf der Grundreihe, dein König steht auf g1 mit Bauern f2, g2, h2 und dein Turm hat die Grundreihe verlassen. Was fehlt dir?',
        options: [
          { text: 'Ein Fluchtfeld für den König, zum Beispiel durch h3', correct: true, explain: 'Genau, sonst droht Grundreihenmatt mit einem einzigen Turmschach.' },
          { text: 'Nichts, der König steht nach der Rochade immer sicher', correct: false, explain: 'Die Grundreihe ist eine der häufigsten Mattfallen unter 1200.' },
          { text: 'Die Dame muss neben den König', correct: false, explain: 'Die Dame gehört ins Spiel. Ein Luftloch löst das Problem billiger.' },
        ],
      },
      { kind: 'puzzles', text: 'Bestrafe ungeschützte Könige:', theme: 'exposedKing', count: 4 },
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
        text: 'Wenn der Gegner etwas schlägt, nimmst du fast automatisch zurück. Starke Spieler fragen vorher: **Gibt es einen Zug, den der Gegner unbedingt beantworten muss?** Ein Schach oder eine große Drohung zuerst, und erst dann zurückschlagen.',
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
      { kind: 'puzzles', text: 'Verwandt: Ablenkung.', theme: 'deflection', count: 4 },
    ],
  },
]
