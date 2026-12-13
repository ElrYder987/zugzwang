// Lektionen. Alle Stellungen und Lösungen werden in den Tests mit Stockfish geprüft.
import { MORE_LESSONS } from './more'
import { ENDGAME_LESSONS } from './endgames2'
import type { Lesson } from './types'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export const LESSONS: Lesson[] = [
  {
    id: 'blunder-check',
    title: 'Der Blunder-Check',
    category: 'denken',
    level: 400,
    summary: 'Drei Fragen vor jedem Zug. Die wichtigste Gewohnheit unter 1200.',
    steps: [
      {
        kind: 'info',
        text: 'Die meisten Partien bis etwa 1200 werden nicht durch Strategie entschieden, sondern durch eingestellte Figuren und übersehene Mates.\n\nGewöhn dir vor **jedem** Zug drei Fragen an:\n\n**1. Was will der Gegner mit seinem letzten Zug?** Welche Figur greift er an, was droht er?\n\n**2. Hängt etwas?** Eine Figur hängt, wenn der Gegner sie angreift und sie nicht gedeckt ist, oder wenn ein billigerer Angreifer sie schlagen kann (zum Beispiel ein Knight die Queen). Ungedeckte Figuren, die niemand angreift, hängen noch nicht, sind aber die nächsten Ziele.\n\n**3. Check, Schlag, Drohung?** Habe ich selbst einen Zug, der etwas gewinnt?',
      },
      {
        kind: 'squares',
        text: 'Weiß ist am Zug. Welche **weißen** Figuren hängen? Klicke alle an.',
        fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/2N2Q2/PPPP1PPP/R1B1K1NR w KQkq - 4 4',
        answer: 'hanging:w',
        success: 'Richtig, hier hängt nichts: Schwarz greift nur den Pawn e4 an, und den deckt der Knight c3. Bc4, Ra1 und Rh1 sind zwar ungedeckt, aber solange niemand sie angreift, hängen sie nicht. Die Frage gehört trotzdem zu jedem Zug.',
      },
      {
        kind: 'squares',
        text: 'Schwarz hat gerade ...Nd4 gespielt. Welche **weißen** Figuren hängen jetzt?',
        fen: 'r1bqkb1r/pppp1ppp/5n2/4p3/2BnP3/2N2Q2/PPPP1PPP/R1B1K1NR w KQkq - 5 5',
        answer: 'hanging:w',
        success: 'Genau: Der Knight auf d4 greift die Queen auf f3 an. Eine Queen, die von einem Knight angegriffen wird, hängt, auch wenn sie gedeckt ist. Achtung, der Knight droht außerdem Nxc2+ mit Fork auf King und Rook a1.',
      },
      {
        kind: 'line',
        text: 'Weiß hat 3.Qh5 gespielt. **Frage 1: Was droht Weiß?** Finde den Zug, der die Drohung stoppt.',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
        line: ['g7g6'],
        alternatives: { 0: ['d8e7', 'd8f6'] },
        hint: 'Queen und Bishop zielen beide auf f7.',
        success: 'Richtig. Weiß drohte Qxf7 mit Checkmate. Nach ...g6 ist f7 sicher und die Queen wird gleich vertrieben.',
      },
      {
        kind: 'choice',
        text: 'Du hast einen tollen Angriffszug gefunden. Was machst du, **bevor** du ihn spielst?',
        options: [
          { text: 'Sofort spielen, bevor ich ihn vergesse', correct: false, explain: 'Genau so entstehen Patzer. Der beste Moment für den Check ist direkt vor dem Klick.' },
          { text: 'Prüfen: Was kann der Gegner nach meinem Zug schlagen oder mit Check spielen?', correct: true, explain: 'Richtig. Stell dir die Stellung nach deinem Zug vor und suche die stärkste Antwort des Gegners.' },
          { text: 'Die Uhr ignorieren und 5 Minuten rechnen', correct: false, explain: 'Rechnen ist gut, aber der Check soll kurz sein: 10 bis 20 Sekunden reichen.' },
        ],
      },
      { kind: 'puzzles', text: 'Jetzt in echten Stellungen: Finde das Hanging Piece, bevor dein Gegner es tut.', theme: 'hangingPiece', count: 5 },
    ],
  },
  {
    id: 'gabel',
    title: 'Die Fork',
    category: 'taktik',
    level: 400,
    summary: 'Eine Figur greift zwei an. Das häufigste Taktikmotiv.',
    steps: [
      {
        kind: 'info',
        text: 'Bei einer **Fork** greift eine Figur zwei oder mehr gegnerische Figuren gleichzeitig an. Der Gegner kann nur eine retten.\n\nAm gefährlichsten sind Knight Forks, weil der Knight springt und nicht blockiert werden kann. Besonders stark: Forks mit Check.',
        fen: 'r3k3/pp3ppp/8/3N4/8/8/PPP2PPP/6K1 w - - 0 1',
        arrows: [{ from: 'd5', to: 'c7', color: 'green' }],
      },
      {
        kind: 'line',
        text: 'Finde die Knight Fork.',
        fen: 'r3k3/pp3ppp/8/3N4/8/8/PPP2PPP/6K1 w - - 0 1',
        line: ['d5c7', 'e8d7', 'c7a8'],
        success: 'Nc7+ greift King und Rook an. Der King muss weg, dann schlägst du den Rook.',
      },
      {
        kind: 'line',
        text: 'Auch die Queen kann gabeln. Finde den Zug, der King und Rook angreift.',
        fen: 'r5k1/6pp/8/8/8/8/5PPP/3Q2K1 w - - 0 1',
        line: ['d1d5', 'g8f8', 'd5a8'],
        success: 'Qd5+ greift über beide Diagonalen den King auf g8 und den Rook auf a8 an.',
      },
      {
        kind: 'line',
        text: 'Selbst ein Pawn kann gabeln. Gewinne eine Figur.',
        fen: '4k3/pp4pp/8/3b1n2/8/4P3/PP3PPP/4R1K1 w - - 0 1',
        line: ['e3e4', 'd5c6', 'e4f5'],
        success: 'e4 greift Bishop und Knight an. Einer von beiden geht verloren.',
      },
      { kind: 'puzzles', text: 'Forks in echten Partien:', theme: 'fork', count: 6 },
    ],
  },
  {
    id: 'fesselung',
    title: 'Pin und Skewer',
    category: 'taktik',
    level: 500,
    summary: 'Figuren auf einer Linie: Die vordere kann nicht weg oder die hintere fällt.',
    steps: [
      {
        kind: 'info',
        text: 'Bei einer **Pin** steht eine Figur vor einer wertvolleren. Ist dahinter der King, darf sie gar nicht ziehen.\n\nGefesselte Figuren greift man mit billigeren Figuren an, zum Beispiel mit Pawns.',
        fen: '4k3/ppp2ppp/3p4/4n3/8/8/PPP2PPP/4R1K1 w - - 0 1',
        arrows: [{ from: 'e1', to: 'e8', color: 'blue' }],
      },
      {
        kind: 'line',
        text: 'Der Knight auf e5 ist an den King gefesselt. Gewinne ihn.',
        fen: '4k3/ppp2ppp/3p4/4n3/8/8/PPP2PPP/4R1K1 w - - 0 1',
        line: ['f2f4', 'e8d7', 'f4e5'],
        hint: 'Greif den gefesselten Knight mit einer billigeren Figur an.',
        success: 'f4 greift den Knight an, und er darf nicht ziehen. Weiß gewinnt eine Figur.',
      },
      {
        kind: 'info',
        text: 'Der **Skewer** ist die umgekehrte Pin: Die wertvollere Figur steht vorne, muss weg, und die dahinter fällt.',
      },
      {
        kind: 'line',
        text: 'Finde den Skewer: King vorne, Queen dahinter.',
        fen: '6q1/8/8/3k4/8/1P6/4B3/7K w - - 0 1',
        line: ['e2c4', 'd5e5', 'c4g8'],
        success: 'Bc4+ trifft den King, und nach dem Ausweichen fällt die Queen auf g8. Der Pawn b3 deckt den Bishop.',
      },
      { kind: 'puzzles', text: 'Pins in echten Partien:', theme: 'pin', count: 5 },
    ],
  },
  {
    id: 'abzug',
    title: 'Discovered Attack',
    category: 'taktik',
    level: 600,
    summary: 'Eine Figur zieht weg und gibt die Linie für eine andere frei.',
    steps: [
      {
        kind: 'info',
        text: 'Beim **Discovered Attack** zieht eine Figur weg und öffnet dabei die Linie einer anderen Figur. So entstehen zwei Angriffe auf einmal.\n\nAm stärksten ist das **Discovered Check**: Die freigegebene Figur gibt Check, und die ziehende Figur darf fast alles schlagen.',
        fen: '4k3/7q/8/8/4B3/8/8/4R1K1 w - - 0 1',
        arrows: [{ from: 'e1', to: 'e8', color: 'blue' }, { from: 'e4', to: 'h7', color: 'green' }],
      },
      {
        kind: 'line',
        text: 'Gewinne die Queen mit Discovered Check.',
        fen: '4k3/7q/8/8/4B3/8/8/4R1K1 w - - 0 1',
        line: ['e4h7'],
        success: 'Bxh7 schlägt die Queen, und der Rook auf e1 gibt gleichzeitig Check.',
      },
      { kind: 'puzzles', text: 'Discovered Attacks in echten Partien:', theme: 'discoveredAttack', count: 5 },
    ],
  },
  {
    id: 'grundreihe',
    title: 'Back Rank Mate',
    category: 'taktik',
    level: 400,
    summary: 'Der King hinter seinen Pawns gefangen. Angreifen und verhindern.',
    steps: [
      {
        kind: 'info',
        text: 'Steht der King hinter drei eigenen Pawns, kann ein Rook oder die Queen auf der Back Rank Checkmate geben.\n\nDie Vorbeugung heißt **Luft schaffen**: ein Pawn-Zug wie h3 (bzw. ...h6) im ruhigen Moment.',
        fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        arrows: [{ from: 'd1', to: 'd8', color: 'green' }],
      },
      { kind: 'line', text: 'Gib Checkmate.', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', line: ['d1d8'], success: 'Rd8 ist Checkmate. Der King hat kein Fluchtfeld.' },
      {
        kind: 'choice',
        text: 'Du hast Weiß, es ist ruhig, und deine Back Rank ist schwach. Welcher Zug beugt vor?',
        fen: '3r2k1/5ppp/8/8/8/8/5PPP/2R3K1 w - - 0 1',
        options: [
          { text: 'h3', correct: true, explain: 'Richtig. Der King bekommt das Fluchtfeld h2.' },
          { text: 'Rc7', correct: false, explain: 'Der Rook verlässt die Back Rank, und ...Rd1 ist sofort Checkmate.' },
          { text: 'Kh1', correct: false, explain: 'Auf h1 ist der King genauso eingesperrt wie auf g1. Es fehlt weiter ein Fluchtfeld.' },
        ],
      },
      { kind: 'puzzles', text: 'Back Rank Mates in echten Partien:', theme: 'backRankMate', count: 5 },
    ],
  },
  {
    id: 'matt-in-1',
    title: 'Mate-Bilder sehen',
    category: 'matt',
    level: 400,
    summary: 'Mate in 1 und 2 blitzschnell erkennen.',
    steps: [
      { kind: 'info', text: 'Wer Mate-Bilder kennt, sieht sie in der Partie. Löse die folgenden Aufgaben schnell und ohne zu raten. Achte darauf, ob der King Fluchtfelder hat.' },
      { kind: 'puzzles', text: 'Mate in 1:', theme: 'mateIn1', count: 6 },
      { kind: 'puzzles', text: 'Mate in 2:', theme: 'mateIn2', count: 5 },
    ],
  },
  {
    id: 'dame-matt',
    title: 'Checkmate mit Queen und King',
    category: 'matt',
    level: 400,
    summary: 'Das wichtigste Basic Mate, ohne Stalemate.',
    steps: [
      {
        kind: 'info',
        text: '**Technik:** Stell die Queen einen Knight-Zug vom gegnerischen King entfernt auf. Sie folgt dem King und verkleinert seinen Kasten, bis er am Rand steht.\n\nDann holst du **deinen King** heran. Erst wenn er hilft, gibst du Checkmate.\n\n**Vorsicht Stalemate:** Hat der gegnerische King keinen Zug und steht nicht im Check, ist es Draw. Lass ihm immer ein Feld, bis zum Checkmate.',
      },
      { kind: 'play', text: 'Gib Checkmate. Stockfish verteidigt sich so gut es geht.', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', goal: 'mate', maxMoves: 25, success: 'Sauber! Dieses Checkmate solltest du im Schlaf können.' },
    ],
  },
  {
    id: 'turm-matt',
    title: 'Checkmate mit Rook und King',
    category: 'matt',
    level: 500,
    summary: 'Den King mit Rook und Opposition an den Rand drücken.',
    steps: [
      {
        kind: 'info',
        text: '**Technik:** Der Rook schneidet den King ab, zum Beispiel entlang einer Linie. Dein King geht auf **Opposition** (Kings stehen sich mit einem Feld Abstand gegenüber). Dann gibt der Rook Check und drückt den King eine Reihe zurück.\n\nHat der Gegner keinen Oppositionszug, machst du einen Wartezug mit dem Rook.',
      },
      { kind: 'play', text: 'Gib Checkmate.', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', goal: 'mate', maxMoves: 35, success: 'Geschafft! Rook-Mate ist Pflicht für jedes Endspiel.' },
    ],
  },
  {
    id: 'treppenmatt',
    title: 'Ladder Mate mit zwei Rooks',
    category: 'matt',
    level: 400,
    summary: 'Zwei Rooks wechseln sich ab und schieben den King zum Rand.',
    steps: [
      { kind: 'info', text: 'Ein Rook hält die Reihe, der andere gibt Check eine Reihe weiter. So geht es Stufe für Stufe zum Rand.\n\nKommt der King einem Rook zu nahe, zieh diesen Rook weit weg auf die andere Seite.' },
      { kind: 'play', text: 'Gib Checkmate.', fen: '8/8/8/4k3/8/8/8/RR4K1 w - - 0 1', goal: 'mate', maxMoves: 15, success: 'Das Ladder Mate sitzt.' },
    ],
  },
  {
    id: 'quadrat',
    title: 'Die Quadratregel',
    category: 'endspiel',
    level: 500,
    summary: 'Holt der King den Passed Pawn ein? Ohne Rechnen erkennen.',
    steps: [
      {
        kind: 'info',
        text: 'Zeichne vom Pawn bis zur Umwandlungsreihe ein **Quadrat**. Kann der King mit seinem Zug ins Quadrat treten, holt er den Pawn ein.',
        fen: '7k/8/8/1p6/8/8/8/5K2 w - - 0 1',
        arrows: [{ from: 'b5', to: 'b1', color: 'blue' }, { from: 'b1', to: 'f1', color: 'blue' }],
      },
      { kind: 'play', text: 'Halte den schwarzen Pawn auf. Draw reicht.', fen: '7k/8/8/1p6/8/8/8/5K2 w - - 0 1', goal: 'draw', maxMoves: 6, success: 'Der King war im Quadrat und hat den Pawn gestoppt.' },
    ],
  },
  {
    id: 'opposition',
    title: 'Opposition im Pawn Endgame',
    category: 'endspiel',
    level: 600,
    summary: 'King und Pawn gegen King: gewinnen und verteidigen.',
    steps: [
      {
        kind: 'info',
        text: '**Opposition:** Die Kings stehen sich mit einem Feld Abstand gegenüber, und wer **nicht** ziehen muss, hat die Opposition.\n\nMit King und Pawn gewinnst du, wenn dein King **vor** dem Pawn steht, idealerweise auf der 6. Reihe.',
      },
      { kind: 'play', text: 'Wandle den Pawn um. Führe den King voran, nicht den Pawn.', fen: '4k3/8/8/4K3/4P3/8/8/8 w - - 0 1', goal: 'promote', maxMoves: 15, success: 'Erst der King, dann der Pawn. So gewinnt man diese Endspiele.' },
      {
        kind: 'info',
        text: 'Jetzt die andere Seite: Mit dem King allein hältst du Draw, wenn du **vor dem Pawn** bleibst und die Opposition nimmst.',
      },
      { kind: 'play', text: 'Du hast Schwarz. Halte Draw.', fen: '8/8/4k3/8/8/4K3/4P3/8 b - - 0 1', goal: 'draw', maxMoves: 12, success: 'Mit der richtigen Opposition kommt der weiße King nicht vorbei.' },
    ],
  },
  {
    id: 'lucena',
    title: 'Lucena: der Brückenbau',
    category: 'endspiel',
    level: 900,
    summary: 'Die wichtigste Gewinntechnik im Rook Endgame.',
    steps: [
      {
        kind: 'info',
        text: 'Dein Pawn steht auf der 7. Reihe, dein King davor. Der gegnerische Rook gibt Check von der Seite.\n\n**Brücke bauen:** Schneide den King mit Check ab, bring deinen Rook auf die 4. Reihe, lauf mit dem King heraus und blocke die Checks mit dem Rook.',
      },
      { kind: 'play', text: 'Gewinne die Stellung.', fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', goal: 'promote', maxMoves: 25, success: 'Brücke gebaut! Damit gewinnst du viele Rook Endgames.' },
    ],
  },
  {
    id: 'philidor',
    title: 'Philidor: Draw im Rook Endgame',
    category: 'endspiel',
    level: 900,
    summary: 'Rook auf die 3. Reihe, dann von hinten Check geben.',
    steps: [
      {
        kind: 'info',
        text: 'Mit Rook gegen Rook und Pawn hältst du Draw, wenn dein King vor dem Pawn steht.\n\n**Regel:** Dein Rook bleibt auf der **6. Reihe** (aus Sicht von Schwarz die 3.) und hält den weißen King fern. Sobald der Pawn auf diese Reihe zieht, gehst du mit dem Rook nach hinten und gibst von dort Check.',
      },
      { kind: 'play', text: 'Du hast Schwarz. Halte Draw.', fen: '4k3/8/r7/4PK2/8/8/8/1R6 b - - 0 1', goal: 'draw', maxMoves: 15, success: 'Philidor gehalten. Diese Verteidigung rettet viele halbe Punkte.' },
    ],
  },
  {
    id: 'prinzipien',
    title: 'Eröffnungsprinzipien',
    category: 'eroeffnung',
    level: 400,
    summary: 'Zentrum, Entwicklung, Castling. Ohne Theorie gut aus der Eröffnung.',
    steps: [
      {
        kind: 'info',
        text: 'Drei Regeln reichen für die ersten 10 Züge:\n\n**1. Zentrum:** Pawns nach e4/d4 (bzw. e5/d5).\n\n**2. Entwicklung:** Knights und Bishops raus, jede Figur nur einmal ziehen, Knights vor Bishops.\n\n**3. King-Sicherheit:** Früh castlen. Die Queen erst ziehen, wenn die Minor Pieces draußen sind.',
      },
      {
        kind: 'choice',
        text: 'Erster Zug mit Weiß. Welcher folgt den Prinzipien?',
        fen: START,
        options: [
          { text: '1.e4', correct: true, explain: 'Besetzt das Zentrum und öffnet Bishop und Queen.' },
          { text: '1.h4', correct: false, explain: 'Ein Rand-Pawn tut nichts fürs Zentrum und schwächt den King.' },
          { text: '1.Na3', correct: false, explain: 'Knights am Rand sind schlecht: Sie kontrollieren nur halb so viele Felder.' },
        ],
      },
      {
        kind: 'choice',
        text: 'Nach 1.e4 e5 2.Nf3 Nc6. Welcher Zug ist der beste Plan?',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
        options: [
          { text: '3.Bc4', correct: true, explain: 'Entwickelt eine Figur, zielt auf f7 und bereitet das Castling vor.' },
          { text: '3.Qd3', correct: false, explain: 'Die Queen zu früh im Spiel wird von Minor Pieces gejagt und verstellt den Bishop.' },
          { text: '3.a3', correct: false, explain: 'Ein Wartezug, der nichts entwickelt.' },
        ],
      },
      {
        kind: 'choice',
        text: 'Nach 1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 d6. Was ist jetzt am wichtigsten?',
        fen: 'r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQK2R w KQkq - 0 6',
        options: [
          { text: '6.0-0', correct: true, explain: 'Castling bringt den King in Sicherheit und den Rook ins Spiel.' },
          { text: '6.Ng5', correct: false, explain: 'Ein Angriff mit nur zwei Figuren, während der King noch in der Mitte steht.' },
          { text: '6.h3', correct: false, explain: 'Manchmal nützlich, aber zuerst kommt die King-Sicherheit.' },
        ],
      },
    ],
  },
  {
    id: 'schaefermatt',
    title: 'Scholar’s Mate abwehren',
    category: 'eroeffnung',
    level: 300,
    summary: 'Die frühe Queen auf h5: abwehren und bestrafen.',
    steps: [
      { kind: 'info', text: 'Gegen 2.Bc4 und 3.Qh5 droht Qxf7 mit Checkmate. Viele verlieren so in den ersten Zügen. Mit dem Blunder-Check (Frage 1: Was droht?) passiert dir das nicht mehr.' },
      {
        kind: 'line',
        text: 'Weiß droht Checkmate auf f7. Wehre es ab.',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
        line: ['g7g6'],
        alternatives: { 0: ['d8e7', 'd8f6'] },
        success: '...g6 stellt sich zwischen Queen und f7 und greift die Queen gleichzeitig an. Sie muss weg.',
      },
      {
        kind: 'line',
        text: 'Weiß versucht es nochmal mit 4.Qf3. Was jetzt?',
        fen: 'r1bqkbnr/pppp1p1p/2n3p1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 1 4',
        line: ['g8f6'],
        alternatives: { 0: ['d8e7'] },
        success: '...Nf6 stellt sich der Queen in den Weg und entwickelt eine Figur. ...Qe7 deckt f7 ebenfalls. Schwarz steht jetzt bequem.',
      },
    ],
  },
  ...MORE_LESSONS,
  ...ENDGAME_LESSONS,
]
