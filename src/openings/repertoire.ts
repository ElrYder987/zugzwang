// Ein kleines, prinzipientreues Repertoire für Spieler bis etwa 1400.
// Wenig Theorie, klare Ideen: Weiß spielt 1.e4 mit Italienisch, Schwarz antwortet 1...e5 und 1...d5.

export interface OpeningLine {
  id: string
  name: string
  /** Seite, die du spielst */
  color: 'white' | 'black'
  group: string
  /** Züge in SAN (englische Figurenkürzel), durch Leerzeichen getrennt */
  moves: string
  /** Erklärung je Halbzug (0 = erster Zug) */
  notes: Record<number, string>
}

export const REPERTOIRE: OpeningLine[] = [
  {
    id: 'w-italian-giuoco', name: 'Italienisch: Giuoco Piano', color: 'white', group: '1.e4 e5',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 a4',
    notes: { 0: 'Zentrum besetzen, Läufer und Dame öffnen.', 2: 'Entwickelt und greift e5 an.', 4: 'Der Läufer zielt auf f7, den schwächsten Punkt bei Schwarz.', 6: 'Bereitet d4 vor und gibt dem Läufer das Rückzugsfeld c2.', 8: 'Solide: e4 ist gedeckt. d4 kommt später.', 10: 'König in Sicherheit, Turm ins Spiel.', 12: 'Der Turm stützt e4 und kann später nach e3.', 14: 'Verhindert ...b5, das den Läufer jagen würde.' },
  },
  {
    id: 'w-italian-twoknights', name: 'Italienisch: Zweispringerspiel', color: 'white', group: '1.e4 e5',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6 c3',
    notes: { 6: 'Ruhig: Deckt e4. Sg5 ist möglich, aber riskant und theoretisch.', 8: 'Rochade zuerst, dann die Mitte.', 10: 'Turm hinter den e-Bauern.', 12: 'Bereitet d4 vor, gleicher Plan wie im Giuoco Piano.' },
  },
  {
    id: 'w-philidor', name: 'Gegen Philidor (2...d6)', color: 'white', group: '1.e4 e5',
    moves: 'e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7 Be2 O-O O-O',
    notes: { 4: 'Schwarz spielt passiv, also öffnest du die Mitte.', 6: 'Zentraler Springer, mehr Raum für Weiß.', 8: 'Entwickeln und e4 decken.', 10: 'Bescheiden, aber solide. Rochade folgt.' },
  },
  {
    id: 'w-petrov', name: 'Gegen Russisch (2...Sf6)', color: 'white', group: '1.e4 e5',
    moves: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3',
    notes: { 4: 'Nimm den Bauern. Achtung: Nach 3...Sxe4?? kommt 4.De2! und Schwarz verliert Material.', 6: 'Erst zurück, dann schlägt Schwarz e4.', 8: 'Zentrum besetzen.', 10: 'Greift den Springer auf e4 an und entwickelt.' },
  },
  {
    id: 'w-sicilian-alapin', name: 'Sizilianisch: Alapin (2.c3)', color: 'white', group: '1.e4 andere',
    moves: 'e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Nc6 Be2',
    notes: { 2: 'Bereitet d4 vor, ohne viel Theorie.', 4: 'Tauschen und mit d4 das Zentrum nehmen.', 6: 'Jetzt steht ein Bauernzentrum.', 8: 'Entwickeln, dann rochieren.' },
  },
  {
    id: 'w-french-advance', name: 'Französisch: Vorstoß', color: 'white', group: '1.e4 andere',
    moves: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Be2',
    notes: { 4: 'Raum gewinnen. Schwarz greift jetzt deine Bauernkette an.', 6: 'Hält d4 mit einem Bauern.', 8: 'Deckt d4 noch einmal.', 10: 'Entwickeln, dann rochieren.' },
  },
  {
    id: 'w-caro-advance', name: 'Caro-Kann: Vorstoß', color: 'white', group: '1.e4 andere',
    moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O',
    notes: { 4: 'Raum am Königsflügel.', 6: 'Natürliche Entwicklung.', 8: 'Ruhig entwickeln und rochieren.' },
  },
  {
    id: 'w-scandi', name: 'Skandinavisch', color: 'white', group: '1.e4 andere',
    moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4',
    notes: { 2: 'Nimm den Bauern.', 4: 'Mit Tempo: Die Dame wird angegriffen.', 6: 'Zentrum besetzen.', 10: 'Aktiver Läufer, dann rochieren.' },
  },
  {
    id: 'b-italian', name: 'Gegen Italienisch', color: 'black', group: 'Gegen 1.e4',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O',
    notes: { 1: 'Symmetrisch ins Zentrum.', 3: 'Deckt e5 und entwickelt.', 5: 'Spiegelbildlich: auch dein Läufer zielt auf f7.', 7: 'Greift e4 an.', 9: 'Deckt e5 und öffnet den Läufer c8.', 11: 'Sicherheit zuerst.' },
  },
  {
    id: 'b-spanish', name: 'Gegen Spanisch', color: 'black', group: 'Gegen 1.e4',
    moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O',
    notes: { 5: 'Stellt die Frage an den Läufer.', 7: 'Entwickeln und e4 angreifen.', 9: 'Bereitet die Rochade vor.', 11: 'Jetzt droht ...b4/...Sxe4 nicht mehr, der Läufer muss weg.', 13: 'Deckt e5.', 15: 'König in Sicherheit.' },
  },
  {
    id: 'b-scotch', name: 'Gegen Schottisch', color: 'black', group: 'Gegen 1.e4',
    moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7',
    notes: { 5: 'Nimm den Bauern.', 7: 'Greift den Springer auf d4 an.', 9: 'Noch ein Angreifer auf d4.', 11: 'Entwickeln, ohne den f-Bauern zu blockieren.' },
  },
  {
    id: 'b-scholar', name: 'Gegen Schäfermatt-Versuche', color: 'black', group: 'Gegen 1.e4',
    moves: 'e4 e5 Bc4 Nc6 Qh5 g6 Qf3 Nf6 Ne2 Bg7',
    notes: { 3: 'Entwickeln und e5 decken.', 5: 'Stoppt das Matt auf f7 und vertreibt die Dame.', 7: 'Blockt die Dame und entwickelt. f7 ist sicher.', 9: 'Fianchetto: Der Läufer wird sehr stark.' },
  },
  {
    id: 'b-early-queen', name: 'Gegen frühes Dh5', color: 'black', group: 'Gegen 1.e4',
    moves: 'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6',
    notes: { 3: 'Deckt e5. Nicht ...Sf6?? wegen Dxe5+.', 5: 'Jetzt droht Dxf7, also ...g6.', 7: 'Wieder blocken und entwickeln.' },
  },
  {
    id: 'b-qgd', name: 'Abgelehntes Damengambit', color: 'black', group: 'Gegen 1.d4',
    moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6',
    notes: { 1: 'Zentrum symmetrisch besetzen.', 3: 'Hält d5 fest. Den Bauern auf c4 nicht nehmen.', 5: 'Entwickeln.', 7: 'Hebt die Fesselung auf.', 9: 'Sicherheit.', 11: 'Fragt den Läufer.', 13: 'Plan: ...Lb7 und ...c5.' },
  },
  {
    id: 'b-london', name: 'Gegen das Londoner System', color: 'black', group: 'Gegen 1.d4',
    moves: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6',
    notes: { 5: 'Sofort Druck auf das Zentrum.', 7: 'Mehr Druck auf d4.', 9: 'Solide, öffnet den Läufer f8.', 11: 'Bietet den Tausch des gefährlichen Läufers auf f4 an.' },
  },
  {
    id: 'b-colle', name: 'Gegen ruhiges 2.Sf3 und 3.e3', color: 'black', group: 'Gegen 1.d4',
    moves: 'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3 Nc6 O-O Bd6',
    notes: { 7: 'Gegen ruhige Aufbauten: ...c5 und aktiv entwickeln.', 11: 'Läufer auf die starke Diagonale.' },
  },
  {
    id: 'b-english', name: 'Gegen Englisch (1.c4)', color: 'black', group: 'Gegen 1.c4 / 1.Sf3',
    moves: 'c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2 Nb6 Nf3 Nc6',
    notes: { 1: 'Wie Sizilianisch mit vertauschten Farben.', 5: 'Mitte besetzen.', 9: 'Der Springer steht auf b6 sicher.', 11: 'Entwickeln und e5 decken.' },
  },
  {
    id: 'b-reti', name: 'Gegen 1.Sf3', color: 'black', group: 'Gegen 1.c4 / 1.Sf3',
    moves: 'Nf3 d5 g3 Nf6 Bg2 c6 O-O Bg4',
    notes: { 1: 'Zentrum nehmen.', 5: 'Stützt d5 und öffnet die Dame.', 7: 'Aktiver Läufer vor ...e6.' },
  },
  {
    id: 'w-london-main', name: 'London: gegen ...d5 und ...Sf6', color: 'white', group: '1.d4: London-System',
    moves: 'd4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3 O-O Bd3 c5 c3 Nc6 Nbd2',
    notes: { 0: 'Zentrum besetzen. Im London-System spielst du fast immer denselben Aufbau.', 2: 'Der Läufer kommt vor e3 heraus, sonst wäre er eingesperrt.', 4: 'Stützt d4 und öffnet den Läufer f1.', 6: 'Entwickeln, deckt d4 und h2.', 8: 'Läufer gegen Läufer: Auf g3 tauschst du nicht freiwillig ab und behältst die Struktur.', 10: 'Der Läufer zielt auf h7, den König von Schwarz.', 12: 'Das Dreieck c3, d4, e3 ist dein Fundament.', 14: 'Springer über d2, damit c3 frei bleibt. Danach Rochade und eventuell Se5.' },
  },
  {
    id: 'w-london-kid', name: 'London: gegen Königsindisch (...g6)', color: 'white', group: '1.d4: London-System',
    moves: 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 c5 c3',
    notes: { 2: 'Gleicher Aufbau, egal was Schwarz macht.', 4: 'Stützt d4.', 6: 'Entwickeln.', 8: 'Gegen ...g6 steht der Läufer auf e2 besser: ...Sh5 kann ihn nicht jagen.', 10: 'Fluchtfeld für den Läufer f4, falls ...Sh5 kommt.', 12: 'Hält d4. Danach Rochade und Sbd2.' },
  },
  {
    id: 'w-london-c5', name: 'London: gegen frühes ...c5', color: 'white', group: '1.d4: London-System',
    moves: 'd4 d5 Bf4 c5 e3 Nc6 c3 Nf6 Nd2 e6 Ngf3 Bd6 Bg3 O-O Bd3',
    notes: { 4: 'Ruhig bleiben: Nicht auf c5 schlagen, einfach den Aufbau spielen.', 6: 'Das Dreieck steht, d4 ist sicher.', 8: 'Springer über d2, damit c3 gedeckt bleibt und Db6 keinen Bauern gewinnt.', 10: 'Entwickeln.', 12: 'Den Läufer nicht gegen d6 tauschen lassen, das würde deine Struktur verbiegen.', 14: 'Alle Figuren entwickelt. Als Nächstes Rochade.' },
  },
  {
    id: 'b-caro-advance', name: 'Caro-Kann: Vorstoß (3.e5)', color: 'black', group: 'Gegen 1.e4: Caro-Kann',
    moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Nd7 O-O Ne7',
    notes: { 1: 'Bereitet ...d5 vor, ohne den Bauern einzustellen.', 3: 'Jetzt greift Schwarz e4 an.', 5: 'Das Wichtigste im Caro-Kann: Der helle Läufer kommt vor ...e6 heraus.', 7: 'Erst jetzt ...e6. Der Läufer steht schon draußen.', 9: 'Flexibel. Der Springer kann nach b6 oder f8 und deckt c5.', 11: 'Der Springer geht über e7 nach g6 oder c8, f6 ist durch den Bauern e5 blockiert.' },
  },
  {
    id: 'b-caro-exchange', name: 'Caro-Kann: Abtausch', color: 'black', group: 'Gegen 1.e4: Caro-Kann',
    moves: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4 Qb3 Qd7',
    notes: { 5: 'Mit dem c-Bauern zurückschlagen: Die Mitte bleibt bei dir.', 7: 'Entwickeln und d4 angreifen.', 9: 'Natürliche Entwicklung.', 11: 'Aktiv: Der Läufer kommt heraus, bevor ...e6 ihn einsperrt.', 13: 'Deckt b7 ohne Probleme. Danach ...e6 und Rochade.' },
  },
  {
    id: 'b-caro-classical', name: 'Caro-Kann: Klassisch (3.Sc3)', color: 'black', group: 'Gegen 1.e4: Caro-Kann',
    moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 Nf3 Nd7 Bd3 Bxd3 Qxd3 e6',
    notes: { 5: 'Schlagen, sonst gerät dein d-Bauer unter Druck.', 7: 'Der Läufer kommt mit Tempo heraus.', 9: 'Rückzug, der Läufer bleibt aktiv.', 11: 'Verhindert Se5 und bereitet ...Sgf6 vor.', 13: 'Einfach tauschen: Weiß verliert seinen besten Angreifer.', 15: 'Solide. Danach ...Sgf6, ...Le7 und Rochade.' },
  },
  {
    id: 'b-caro-panov', name: 'Caro-Kann: Panow-Angriff (4.c4)', color: 'black', group: 'Gegen 1.e4: Caro-Kann',
    moves: 'e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Be7 cxd5 Nxd5',
    notes: { 7: 'Greift d5 an und entwickelt.', 9: 'Stützt d5. Der Läufer f8 wird frei.', 11: 'Entwickeln und dann rochieren.', 13: 'Der Springer steht stark auf d5. Weiß hat einen isolierten d-Bauern: dein langfristiges Ziel.' },
  },
  {
    id: 'b-caro-twoknights', name: 'Caro-Kann: Zwei Springer', color: 'black', group: 'Gegen 1.e4: Caro-Kann',
    moves: 'e4 c6 Nc3 d5 Nf3 Bg4 h3 Bxf3 Qxf3 e6 d4 Nf6',
    notes: { 3: 'Wie immer: ...d5.', 5: 'Der Läufer fesselt den Springer.', 7: 'Tauschen. Das Läuferpaar ist hier weniger wichtig als eine gesunde Struktur.', 9: 'Solide Mitte.', 11: 'Entwickeln. Danach ...Sbd7, ...Le7 und Rochade.' },
  },
]
