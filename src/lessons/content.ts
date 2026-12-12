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
        text: 'Die meisten Partien bis etwa 1200 werden nicht durch Strategie entschieden, sondern durch eingestellte Figuren und übersehene Matts.\n\nGewöhn dir vor **jedem** Zug drei Fragen an:\n\n**1. Was will der Gegner mit seinem letzten Zug?** Welche Figur greift er an, was droht er?\n\n**2. Hängt etwas?** Steht eine meiner Figuren ungedeckt oder wird sie von einer billigeren Figur angegriffen?\n\n**3. Schach, Schlag, Drohung?** Habe ich selbst einen Zug, der etwas gewinnt?',
      },
      {
        kind: 'squares',
        text: 'Weiß ist am Zug. Welche **weißen** Figuren hängen? Klicke alle an.',
        fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/2N2Q2/PPPP1PPP/R1B1K1NR w KQkq - 4 4',
        answer: 'hanging:w',
        success: 'Richtig. Der Läufer auf c4 ist gedeckt und nicht angegriffen. Hier hängt nichts, aber die Frage gehört trotzdem zu jedem Zug.',
      },
      {
        kind: 'squares',
        text: 'Schwarz hat gerade ...Sd4 gespielt. Welche **weißen** Figuren hängen jetzt?',
        fen: 'r1bqkb1r/pppp1ppp/5n2/4p3/2BnP3/2N2Q2/PPPP1PPP/R1B1K1NR w KQkq - 5 5',
        answer: 'hanging:w',
        success: 'Genau: Der Springer auf d4 greift die Dame auf f3 an. Eine Dame, die von einem Springer angegriffen wird, „hängt“, auch wenn sie gedeckt ist.',
      },
      {
        kind: 'line',
        text: 'Weiß hat 3.Dh5 gespielt. **Frage 1: Was droht Weiß?** Finde den Zug, der die Drohung stoppt.',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
        line: ['g7g6'],
        alternatives: { 0: ['d8e7', 'd8f6'] },
        hint: 'Dame und Läufer zielen beide auf f7.',
        success: 'Richtig. Weiß drohte Dxf7 matt. Nach ...g6 ist f7 sicher und die Dame wird gleich vertrieben.',
      },
      {
        kind: 'choice',
        text: 'Du hast einen tollen Angriffszug gefunden. Was machst du, **bevor** du ihn spielst?',
        options: [
          { text: 'Sofort spielen, bevor ich ihn vergesse', correct: false, explain: 'Genau so entstehen Patzer. Der beste Moment für den Check ist direkt vor dem Klick.' },
          { text: 'Prüfen: Was kann der Gegner nach meinem Zug schlagen oder mit Schach spielen?', correct: true, explain: 'Richtig. Stell dir die Stellung nach deinem Zug vor und suche die stärkste Antwort des Gegners.' },
          { text: 'Die Uhr ignorieren und 5 Minuten rechnen', correct: false, explain: 'Rechnen ist gut, aber der Check soll kurz sein: 10 bis 20 Sekunden reichen.' },
        ],
      },
      { kind: 'puzzles', text: 'Jetzt in echten Stellungen: Finde die hängende Figur, bevor dein Gegner es tut.', theme: 'hangingPiece', count: 5 },
    ],
  },
  {
    id: 'gabel',
    title: 'Die Gabel',
    category: 'taktik',
    level: 400,
    summary: 'Eine Figur greift zwei an. Das häufigste Taktikmotiv.',
    steps: [
      {
        kind: 'info',
        text: 'Bei einer **Gabel** greift eine Figur zwei oder mehr gegnerische Figuren gleichzeitig an. Der Gegner kann nur eine retten.\n\nAm gefährlichsten sind Springergabeln, weil der Springer springt und nicht blockiert werden kann. Besonders stark: Gabeln mit Schach.',
        fen: 'r3k3/pp3ppp/8/3N4/8/8/PPP2PPP/6K1 w - - 0 1',
        arrows: [{ from: 'd5', to: 'c7', color: 'green' }],
      },
      {
        kind: 'line',
        text: 'Finde die Springergabel.',
        fen: 'r3k3/pp3ppp/8/3N4/8/8/PPP2PPP/6K1 w - - 0 1',
        line: ['d5c7', 'e8d7', 'c7a8'],
        success: 'Sc7+ greift König und Turm an. Der König muss weg, dann schlägst du den Turm.',
      },
      {
        kind: 'line',
        text: 'Auch die Dame kann gabeln. Finde den Zug, der König und Turm angreift.',
        fen: 'r5k1/6pp/8/8/8/8/5PPP/3Q2K1 w - - 0 1',
        line: ['d1d5', 'g8f8', 'd5a8'],
        success: 'Dd5+ greift über beide Diagonalen den König auf g8 und den Turm auf a8 an.',
      },
      {
        kind: 'line',
        text: 'Selbst ein Bauer kann gabeln. Gewinne eine Figur.',
        fen: '4k3/pp4pp/8/3b1n2/8/4P3/PP3PPP/4R1K1 w - - 0 1',
        line: ['e3e4', 'd5c6', 'e4f5'],
        success: 'e4 greift Läufer und Springer an. Einer von beiden geht verloren.',
      },
      { kind: 'puzzles', text: 'Gabeln in echten Partien:', theme: 'fork', count: 6 },
    ],
  },
  {
    id: 'fesselung',
    title: 'Fesselung und Spieß',
    category: 'taktik',
    level: 500,
    summary: 'Figuren auf einer Linie: Die vordere kann nicht weg oder die hintere fällt.',
    steps: [
      {
        kind: 'info',
        text: 'Bei einer **Fesselung** steht eine Figur vor einer wertvolleren. Ist dahinter der König, darf sie gar nicht ziehen.\n\nGefesselte Figuren greift man mit billigeren Figuren an, zum Beispiel mit Bauern.',
        fen: '4k3/ppp2ppp/3p4/4n3/8/8/PPP2PPP/4R1K1 w - - 0 1',
        arrows: [{ from: 'e1', to: 'e8', color: 'blue' }],
      },
      {
        kind: 'line',
        text: 'Der Springer auf e5 ist an den König gefesselt. Gewinne ihn.',
        fen: '4k3/ppp2ppp/3p4/4n3/8/8/PPP2PPP/4R1K1 w - - 0 1',
        line: ['f2f4', 'e8d7', 'f4e5'],
        hint: 'Greif den gefesselten Springer mit einer billigeren Figur an.',
        success: 'f4 greift den Springer an, und er darf nicht ziehen. Weiß gewinnt eine Figur.',
      },
      {
        kind: 'info',
        text: 'Der **Spieß** ist die umgekehrte Fesselung: Die wertvollere Figur steht vorne, muss weg, und die dahinter fällt.',
      },
      {
        kind: 'line',
        text: 'Finde den Spieß: König vorne, Dame dahinter.',
        fen: '6q1/8/8/3k4/8/1P6/4B3/7K w - - 0 1',
        line: ['e2c4', 'd5e5', 'c4g8'],
        success: 'Lc4+ trifft den König, und nach dem Ausweichen fällt die Dame auf g8. Der Bauer b3 deckt den Läufer.',
      },
      { kind: 'puzzles', text: 'Fesselungen in echten Partien:', theme: 'pin', count: 5 },
    ],
  },
  {
    id: 'abzug',
    title: 'Abzugsangriff',
    category: 'taktik',
    level: 600,
    summary: 'Eine Figur zieht weg und gibt die Linie für eine andere frei.',
    steps: [
      {
        kind: 'info',
        text: 'Beim **Abzugsangriff** zieht eine Figur weg und öffnet dabei die Linie einer anderen Figur. So entstehen zwei Angriffe auf einmal.\n\nAm stärksten ist das **Abzugsschach**: Die freigegebene Figur gibt Schach, und die ziehende Figur darf fast alles schlagen.',
        fen: '4k3/7q/8/8/4B3/8/8/4R1K1 w - - 0 1',
        arrows: [{ from: 'e1', to: 'e8', color: 'blue' }, { from: 'e4', to: 'h7', color: 'green' }],
      },
      {
        kind: 'line',
        text: 'Gewinne die Dame mit Abzugsschach.',
        fen: '4k3/7q/8/8/4B3/8/8/4R1K1 w - - 0 1',
        line: ['e4h7'],
        success: 'Lxh7 schlägt die Dame, und der Turm auf e1 gibt gleichzeitig Schach.',
      },
      { kind: 'puzzles', text: 'Abzugsangriffe in echten Partien:', theme: 'discoveredAttack', count: 5 },
    ],
  },
  {
    id: 'grundreihe',
    title: 'Grundreihenmatt',
    category: 'taktik',
    level: 400,
    summary: 'Der König hinter seinen Bauern gefangen. Angreifen und verhindern.',
    steps: [
      {
        kind: 'info',
        text: 'Steht der König hinter drei eigenen Bauern, kann ein Turm oder die Dame auf der Grundreihe matt setzen.\n\nDie Vorbeugung heißt **Luft schaffen**: ein Bauernzug wie h3 (bzw. ...h6) im ruhigen Moment.',
        fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        arrows: [{ from: 'd1', to: 'd8', color: 'green' }],
      },
      { kind: 'line', text: 'Setze matt.', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', line: ['d1d8'], success: 'Td8 matt. Der König hat kein Fluchtfeld.' },
      {
        kind: 'choice',
        text: 'Du hast Weiß, es ist ruhig, und deine Grundreihe ist schwach. Welcher Zug beugt vor?',
        fen: '3r2k1/5ppp/8/8/8/8/5PPP/2R3K1 w - - 0 1',
        options: [
          { text: 'h3', correct: true, explain: 'Richtig. Der König bekommt das Fluchtfeld h2.' },
          { text: 'Tc8', correct: false, explain: 'Nach Txc8 ist zwar getauscht, aber Grundsatz bleibt: Wer die Grundreihe nicht absichert, verliert solche Stellungen oft.' },
          { text: 'Kf1', correct: false, explain: 'Das geht auch, aber ein Luftloch mit h3 ist die dauerhafte Lösung.' },
        ],
      },
      { kind: 'puzzles', text: 'Grundreihenmatts in echten Partien:', theme: 'backRankMate', count: 5 },
    ],
  },
  {
    id: 'matt-in-1',
    title: 'Mattbilder sehen',
    category: 'matt',
    level: 400,
    summary: 'Matt in 1 und 2 blitzschnell erkennen.',
    steps: [
      { kind: 'info', text: 'Wer Mattbilder kennt, sieht sie in der Partie. Löse die folgenden Aufgaben schnell und ohne zu raten. Achte darauf, ob der König Fluchtfelder hat.' },
      { kind: 'puzzles', text: 'Matt in 1:', theme: 'mateIn1', count: 6 },
      { kind: 'puzzles', text: 'Matt in 2:', theme: 'mateIn2', count: 5 },
    ],
  },
  {
    id: 'dame-matt',
    title: 'Matt mit Dame und König',
    category: 'matt',
    level: 400,
    summary: 'Das wichtigste Grundmatt, ohne Patt.',
    steps: [
      {
        kind: 'info',
        text: '**Technik:** Stell die Dame einen Springerzug vom gegnerischen König entfernt auf. Sie folgt dem König und verkleinert seinen Kasten, bis er am Rand steht.\n\nDann holst du **deinen König** heran. Erst wenn er hilft, gibst du matt.\n\n**Vorsicht Patt:** Hat der gegnerische König keinen Zug und steht nicht im Schach, ist es Remis. Lass ihm immer ein Feld, bis zum Matt.',
      },
      { kind: 'play', text: 'Setze matt. Stockfish verteidigt sich so gut es geht.', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', goal: 'mate', maxMoves: 25, success: 'Sauber! Dieses Matt solltest du im Schlaf können.' },
    ],
  },
  {
    id: 'turm-matt',
    title: 'Matt mit Turm und König',
    category: 'matt',
    level: 500,
    summary: 'Den König mit Turm und Opposition an den Rand drücken.',
    steps: [
      {
        kind: 'info',
        text: '**Technik:** Der Turm schneidet den König ab, zum Beispiel entlang einer Linie. Dein König geht auf **Opposition** (Könige stehen sich mit einem Feld Abstand gegenüber). Dann gibt der Turm Schach und drückt den König eine Reihe zurück.\n\nHat der Gegner keinen Oppositionszug, machst du einen Wartezug mit dem Turm.',
      },
      { kind: 'play', text: 'Setze matt.', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', goal: 'mate', maxMoves: 35, success: 'Geschafft! Turmmatt ist Pflicht für jedes Endspiel.' },
    ],
  },
  {
    id: 'treppenmatt',
    title: 'Treppenmatt mit zwei Türmen',
    category: 'matt',
    level: 400,
    summary: 'Zwei Türme wechseln sich ab und schieben den König zum Rand.',
    steps: [
      { kind: 'info', text: 'Ein Turm hält die Reihe, der andere gibt Schach eine Reihe weiter. So geht es Stufe für Stufe zum Rand.\n\nKommt der König einem Turm zu nahe, zieh diesen Turm weit weg auf die andere Seite.' },
      { kind: 'play', text: 'Setze matt.', fen: '8/8/8/4k3/8/8/8/RR4K1 w - - 0 1', goal: 'mate', maxMoves: 15, success: 'Das Treppenmatt sitzt.' },
    ],
  },
  {
    id: 'quadrat',
    title: 'Die Quadratregel',
    category: 'endspiel',
    level: 500,
    summary: 'Holt der König den Freibauern ein? Ohne Rechnen erkennen.',
    steps: [
      {
        kind: 'info',
        text: 'Zeichne vom Bauern bis zur Umwandlungsreihe ein **Quadrat**. Kann der König mit seinem Zug ins Quadrat treten, holt er den Bauern ein.',
        fen: '7k/8/8/1p6/8/8/8/5K2 w - - 0 1',
        arrows: [{ from: 'b5', to: 'b1', color: 'blue' }, { from: 'b1', to: 'f1', color: 'blue' }],
      },
      { kind: 'play', text: 'Halte den schwarzen Bauern auf. Remis reicht.', fen: '7k/8/8/1p6/8/8/8/5K2 w - - 0 1', goal: 'draw', maxMoves: 6, success: 'Der König war im Quadrat und hat den Bauern gestoppt.' },
    ],
  },
  {
    id: 'opposition',
    title: 'Opposition im Bauernendspiel',
    category: 'endspiel',
    level: 600,
    summary: 'König und Bauer gegen König: gewinnen und verteidigen.',
    steps: [
      {
        kind: 'info',
        text: '**Opposition:** Die Könige stehen sich mit einem Feld Abstand gegenüber, und wer **nicht** ziehen muss, hat die Opposition.\n\nMit König und Bauer gewinnst du, wenn dein König **vor** dem Bauern steht, idealerweise auf der 6. Reihe.',
      },
      { kind: 'play', text: 'Wandle den Bauern um. Führe den König voran, nicht den Bauern.', fen: '4k3/8/8/4K3/4P3/8/8/8 w - - 0 1', goal: 'promote', maxMoves: 15, success: 'Erst der König, dann der Bauer. So gewinnt man diese Endspiele.' },
      {
        kind: 'info',
        text: 'Jetzt die andere Seite: Mit dem König allein hältst du Remis, wenn du **vor dem Bauern** bleibst und die Opposition nimmst.',
      },
      { kind: 'play', text: 'Du hast Schwarz. Halte Remis.', fen: '8/8/4k3/8/8/4K3/4P3/8 b - - 0 1', goal: 'draw', maxMoves: 12, success: 'Mit der richtigen Opposition kommt der weiße König nicht vorbei.' },
    ],
  },
  {
    id: 'lucena',
    title: 'Lucena: der Brückenbau',
    category: 'endspiel',
    level: 900,
    summary: 'Die wichtigste Gewinntechnik im Turmendspiel.',
    steps: [
      {
        kind: 'info',
        text: 'Dein Bauer steht auf der 7. Reihe, dein König davor. Der gegnerische Turm gibt Schach von der Seite.\n\n**Brücke bauen:** Schneide den König mit Schach ab, bring deinen Turm auf die 4. Reihe, lauf mit dem König heraus und blocke die Schachs mit dem Turm.',
      },
      { kind: 'play', text: 'Gewinne die Stellung.', fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', goal: 'promote', maxMoves: 25, success: 'Brücke gebaut! Damit gewinnst du viele Turmendspiele.' },
    ],
  },
  {
    id: 'philidor',
    title: 'Philidor: Remis im Turmendspiel',
    category: 'endspiel',
    level: 900,
    summary: 'Turm auf die 3. Reihe, dann von hinten Schach geben.',
    steps: [
      {
        kind: 'info',
        text: 'Mit Turm gegen Turm und Bauer hältst du Remis, wenn dein König vor dem Bauern steht.\n\n**Regel:** Dein Turm bleibt auf der **6. Reihe** (aus Sicht von Schwarz die 3.) und hält den weißen König fern. Sobald der Bauer auf diese Reihe zieht, gehst du mit dem Turm nach hinten und gibst von dort Schach.',
      },
      { kind: 'play', text: 'Du hast Schwarz. Halte Remis.', fen: '4k3/8/r7/4PK2/8/8/8/1R6 b - - 0 1', goal: 'draw', maxMoves: 15, success: 'Philidor gehalten. Diese Verteidigung rettet viele halbe Punkte.' },
    ],
  },
  {
    id: 'prinzipien',
    title: 'Eröffnungsprinzipien',
    category: 'eroeffnung',
    level: 400,
    summary: 'Zentrum, Entwicklung, Rochade. Ohne Theorie gut aus der Eröffnung.',
    steps: [
      {
        kind: 'info',
        text: 'Drei Regeln reichen für die ersten 10 Züge:\n\n**1. Zentrum:** Bauern nach e4/d4 (bzw. e5/d5).\n\n**2. Entwicklung:** Springer und Läufer raus, jede Figur nur einmal ziehen, Springer vor Läufern.\n\n**3. Königssicherheit:** Früh rochieren. Die Dame erst ziehen, wenn die Leichtfiguren draußen sind.',
      },
      {
        kind: 'choice',
        text: 'Erster Zug mit Weiß. Welcher folgt den Prinzipien?',
        fen: START,
        options: [
          { text: '1.e4', correct: true, explain: 'Besetzt das Zentrum und öffnet Läufer und Dame.' },
          { text: '1.h4', correct: false, explain: 'Ein Randbauer tut nichts fürs Zentrum und schwächt den König.' },
          { text: '1.Sa3', correct: false, explain: 'Springer am Rand sind schlecht: Sie kontrollieren nur halb so viele Felder.' },
        ],
      },
      {
        kind: 'choice',
        text: 'Nach 1.e4 e5 2.Sf3 Sc6. Welcher Zug ist der beste Plan?',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
        options: [
          { text: '3.Lc4', correct: true, explain: 'Entwickelt eine Figur, zielt auf f7 und bereitet die Rochade vor.' },
          { text: '3.Dd3', correct: false, explain: 'Die Dame zu früh im Spiel wird von Leichtfiguren gejagt und verstellt den Läufer.' },
          { text: '3.a3', correct: false, explain: 'Ein Wartezug, der nichts entwickelt.' },
        ],
      },
      {
        kind: 'choice',
        text: 'Nach 1.e4 e5 2.Sf3 Sc6 3.Lc4 Lc5 4.c3 Sf6 5.d3 d6. Was ist jetzt am wichtigsten?',
        fen: 'r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQK2R w KQkq - 0 6',
        options: [
          { text: '6.0-0', correct: true, explain: 'Rochade bringt den König in Sicherheit und den Turm ins Spiel.' },
          { text: '6.Sg5', correct: false, explain: 'Ein Angriff mit nur zwei Figuren, während der König noch in der Mitte steht.' },
          { text: '6.h3', correct: false, explain: 'Manchmal nützlich, aber zuerst kommt die Königssicherheit.' },
        ],
      },
    ],
  },
  {
    id: 'schaefermatt',
    title: 'Schäfermatt abwehren',
    category: 'eroeffnung',
    level: 300,
    summary: 'Die frühe Dame auf h5: abwehren und bestrafen.',
    steps: [
      { kind: 'info', text: 'Gegen 2.Lc4 und 3.Dh5 droht Dxf7 matt. Viele verlieren so in den ersten Zügen. Mit dem Blunder-Check (Frage 1: Was droht?) passiert dir das nicht mehr.' },
      {
        kind: 'line',
        text: 'Weiß droht Matt auf f7. Wehre es ab.',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
        line: ['g7g6'],
        alternatives: { 0: ['d8e7', 'd8f6'] },
        success: '...g6 deckt f7 nicht direkt, aber greift die Dame an. Sie muss weg.',
      },
      {
        kind: 'line',
        text: 'Weiß versucht es nochmal mit 4.Df3. Was jetzt?',
        fen: 'r1bqkbnr/pppp1p1p/2n3p1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 1 4',
        line: ['g8f6'],
        alternatives: { 0: ['d8e7'] },
        success: '...Sf6 stellt sich der Dame in den Weg und entwickelt eine Figur. ...De7 deckt f7 ebenfalls. Schwarz steht jetzt bequem.',
      },
    ],
  },
  ...MORE_LESSONS,
  ...ENDGAME_LESSONS,
]
