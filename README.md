# Zugzwang

Persönliche Schach-Trainingsplattform: Sie lädt deine Partien von chess.com, analysiert sie mit Stockfish direkt im Browser und macht aus deinen eigenen Fehlern Trainingsaufgaben.

## Was Phase 1 kann

- **Import:** Partien eines chess.com-Kontos über die öffentliche API (nacheinander, ohne Login).
- **Analyse:** Stockfish 19 Lite als Web Worker bewertet jeden Zug nach Verlust an Gewinnwahrscheinlichkeit. Auffällige Züge werden mit höherer Tiefe nachgeprüft.
- **Partie-Review:** Züge durchschalten (Pfeiltasten), Gewinnchancen-Balken, Verlaufskurve, Bewertung jedes Zuges: Brillant, Stark, Bester Zug, Ausgezeichnet, Gut, Eröffnung, Ungenau, Fehler, Chance verpasst, Patzer. Der beste Zug erscheint als Pfeil.
- **Training „Meine Fehler“:** Die Stellung vor jedem eigenen Fehler (ab „Fehler“) wird zur Karte. Du suchst den besseren Zug; ein falscher Zug zeigt die Widerlegung. Wiederholung nach FSRS.
- **Übersicht:** Rapid-Verlauf, Genauigkeit, Patzer pro Partie, häufigste Fehlerarten.

Alle Daten bleiben lokal im Browser (IndexedDB).

## Entwickeln

```bash
npm install
npm run dev     # kopiert die Engine nach public/engine und startet Vite
npm test        # Unit- und Engine-Tests (Stockfish läuft in Node)
npm run build
```

## Bausteine

| Paket | Zweck | Lizenz |
| --- | --- | --- |
| chess.js | Regeln, PGN, FEN | BSD-2 |
| @lichess-org/chessground | Brett | GPL-3.0 |
| stockfish (19, lite single) | Engine | GPL-3.0 |
| ts-fsrs | Wiederholungsplan | MIT |
| dexie | IndexedDB | Apache-2.0 |

## Hinweise zur Bewertung

Die Einstufung lehnt sich an die Lichess-Schwellen an (Verlust an Gewinnwahrscheinlichkeit: 10/20/30 Prozentpunkte). „Brillant“ heißt: bester Zug mit Figurenopfer. „Stark“ heißt: einziger guter Zug (zweitbester Zug deutlich schlechter). „Eröffnung“ ist eine Näherung für solide Züge in den ersten vier Zügen, es gibt noch kein Eröffnungsbuch.

## Lizenz

GPL-3.0-or-later, wegen Chessground und Stockfish.

Figurensätze in `public/pieces/` stammen aus dem Lichess-Projekt (lichess-org/lila) und behalten ihre eigenen Lizenzen: Celtic, Fantasy, Spatial (Maurizio Monge, MIT), Papercut (Nikolay Anzarov, CC BY 4.0), Totoy (Kosal Sen, CC BY 4.0), RhosGFX (CC0), Chessnut (Alexis Luengas, Apache 2.0), Merida (GPLv2+), MP Chess (Maxime Chupin, GPLv3+) sowie Maestro, Cardinal, Staunty, Tatiana, Fresca, Gioco, Dubrovny, IC Pieces (sadsnake1), California (Jerry S.), Cooke (fejfar), Caliente (avi), Anarcandy (caderek), alle CC BY-NC-SA 4.0, also nur nicht-kommerziell. Puzzles: Lichess-Puzzle-Datenbank (CC0).
