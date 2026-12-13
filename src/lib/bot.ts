// Bot-Leiter: Übungsgegner mit eigener Persönlichkeit und Stärke auf Basis von Stockfish.
// Schwache Bots spielen menschenähnlich schwach: Sie schauen oft nur einen Zug weit (übersehen Drohungen,
// schlagen gierig) und wählen nicht immer den besten Kandidatenzug. Alle Figuren sind frei erfunden.
import { Chess } from 'chess.js'
import { db, getSetting, setSetting } from './db'
import type { ChessEngine } from './uci'
import type { Score } from './winprob'

export type BotStyle = 'chaotisch' | 'gierig' | 'angriffslustig' | 'solide' | 'ausgewogen'
export type BotEvent = 'greet' | 'check' | 'capture' | 'userBlunder' | 'botBlunder' | 'win' | 'lose' | 'draw'

export interface BotLevel {
  id: string
  name: string
  /** Kurzbeschreibung, z. B. „Parkbank-Legende“ */
  title: string
  rating: number
  style: BotStyle
  bio: string
  /** Farbe des Avatars */
  hue: number
  depth: number
  /** Wie viele Kandidatenzüge der Bot betrachtet */
  candidates: number
  /** Temperatur in Centipawns: je höher, desto öfter ein schwächerer Kandidat */
  temp: number
  /** Wahrscheinlichkeit, nur einen Halbzug weit zu schauen (menschlicher Übersehfehler) */
  shallow: number
  /** Spiegel-Bot: Wahrscheinlichkeit, eine geschenkte Figur nicht zu nehmen (wie du laut deinen Partien) */
  blindToGifts?: number
  voice: { pitch: number; rate: number }
  lines: Record<BotEvent, string[]>
}

export const BOTS: BotLevel[] = [
  {
    id: 'kiki', name: 'Kiki', title: 'Hat gestern die Regeln gelernt', rating: 250, style: 'chaotisch', hue: 330,
    bio: 'Zieht, was gerade gut aussieht. Lässt fast alles hängen.', depth: 2, candidates: 6, temp: 380, shallow: 0.6,
    voice: { pitch: 1.5, rate: 1.1 },
    lines: {
      greet: ['Hiii! Wie zieht nochmal das Pferd?', 'Ich hab gehört, Schach ist wie Dame. Stimmt das?'],
      check: ['Schach! Sagt man das so?', 'Ups, Schach!'],
      capture: ['Meins!', 'Hihi, gefressen.'],
      userBlunder: ['Darf ich das nehmen? Ich nehm das.', 'Oh, das stand da einfach rum!'],
      botBlunder: ['Wo ist mein Turm hin?', 'Das war Absicht. Glaub ich.'],
      win: ['Ich hab gewonnen?! Krass!'],
      lose: ['Gut gespielt! Nochmal?', 'Das ging schnell.'],
      draw: ['Unentschieden ist auch schön.'],
    },
  },
  {
    id: 'bert', name: 'Opa Bert', title: 'Parkbank-Legende', rating: 450, style: 'gierig', hue: 30,
    bio: 'Spielt seit 50 Jahren im Stadtpark. Schlägt alles, was nicht wegläuft.', depth: 3, candidates: 5, temp: 260, shallow: 0.5,
    voice: { pitch: 0.7, rate: 0.85 },
    lines: {
      greet: ['Na, Jungchen. Eine Partie, bevor es dunkel wird?', 'Setz dich. Ich hab Zeit, die Tauben auch.'],
      check: ['Schach, mein Lieber!', 'Und was jetzt?'],
      capture: ['Geschlagen ist geschlagen.', 'Das nehm ich mit, danke.'],
      userBlunder: ['Hoppla. Das hätte ich früher auch gemacht.', 'Da hat jemand nicht aufgepasst.'],
      botBlunder: ['Meine Brille, wo ist meine Brille?', 'Früher hab ich so was gesehen.'],
      win: ['Gut gekämpft. Komm morgen wieder.'],
      lose: ['Respekt. Du wirst mal richtig gut.'],
      draw: ['Remis. Wie bei mir und meiner Frau.'],
    },
  },
  {
    id: 'lukas', name: 'LiveLukas', title: 'Streamer, immer auf Sendung', rating: 600, style: 'angriffslustig', hue: 270,
    bio: 'Spielt nur für den Chat. Greift an, auch wenn es nicht passt.', depth: 4, candidates: 5, temp: 165, shallow: 0.35,
    voice: { pitch: 1.2, rate: 1.25 },
    lines: {
      greet: ['Chat, wir haben einen neuen Gegner! Sagt Hallo!', 'Okay okay, heute wird gespeedrunt.'],
      check: ['SCHACH! Chat, habt ihr das gesehen?!', 'Clip it! Clip it!'],
      capture: ['Einfach gefressen, Chat!', 'Easy Material.'],
      userBlunder: ['NEIN. Chat, er hat sie hängen lassen!', 'Das kommt ins Highlight-Video.'],
      botBlunder: ['Chat, das war ein Test. Ihr habt bestanden.', 'Wer hat mir den Zug vorgesagt?!'],
      win: ['GG! Chat, Sub-Goal erreicht!'],
      lose: ['GG. Chat, wir reden nicht darüber.'],
      draw: ['Remis? Chat, ich akzeptiere das. Widerwillig.'],
    },
  },
  {
    id: 'nina', name: 'Nina', title: 'Neu im Schachverein', rating: 750, style: 'ausgewogen', hue: 190,
    bio: 'Kennt die Eröffnungsregeln, vergisst im Mittelspiel aber gern den Blunder-Check.', depth: 4, candidates: 4, temp: 150, shallow: 0.33,
    voice: { pitch: 1.25, rate: 1.0 },
    lines: {
      greet: ['Hallo! Ich übe gerade Eröffnungen. Viel Glück!'],
      check: ['Schach.', 'Achtung, Schach!'],
      capture: ['Den nehm ich.', 'Tausch ist okay, oder?'],
      userBlunder: ['Oh, war das Absicht?', 'Da war die Figur ungedeckt.'],
      botBlunder: ['Mist, das hab ich nicht gesehen.', 'Blunder-Check vergessen …'],
      win: ['Juhu! Danke für die Partie!'],
      lose: ['Du warst besser. Ich muss mehr Taktik üben.'],
      draw: ['Remis, fair.'],
    },
  },
  {
    id: 'tank', name: 'Tank', title: 'Trashtalker', rating: 900, style: 'angriffslustig', hue: 0,
    bio: 'Redet mehr, als er rechnet. Greift immer an.', depth: 6, candidates: 4, temp: 110, shallow: 0.25,
    voice: { pitch: 0.8, rate: 1.15 },
    lines: {
      greet: ['Bist du sicher, dass du das willst?', 'Ich hoffe, du hast Taschentücher dabei.'],
      check: ['Schach. Gewöhn dich dran.', 'Lauf, König, lauf!'],
      capture: ['Zu einfach.', 'Danke für das Geschenk.'],
      userBlunder: ['Haha, hast du überhaupt hingeschaut?', 'Das war ja fast schon nett von dir.'],
      botBlunder: ['Das … war geplant. Psychologie.', 'Okay, das zählt nicht.'],
      win: ['Wie erwartet.'],
      lose: ['Glück gehabt. Revanche, sofort.'],
      draw: ['Remis? Ich war kurz davor, dich zu zerlegen.'],
    },
  },
  {
    id: 'mo', name: 'Mo', title: 'Blitzspieler aus dem Café', rating: 1050, style: 'gierig', hue: 140,
    bio: 'Spielt schnell und nimmt jeden Bauern mit.', depth: 6, candidates: 3, temp: 90, shallow: 0.2,
    voice: { pitch: 1.0, rate: 1.3 },
    lines: {
      greet: ['Schnell eine? Mein Kaffee wird kalt.'],
      check: ['Schach, zack.', 'Und Schach.'],
      capture: ['Bauer ist Bauer.', 'Mitgenommen.'],
      userBlunder: ['Danke, gerne wieder.', 'Zu schnell gezogen, was?'],
      botBlunder: ['Ah, zu schnell. Typisch ich.'],
      win: ['GG, nächste?'],
      lose: ['Okay, du hast mich erwischt. Noch eine?'],
      draw: ['Remis, passt. Kaffee ist eh alle.'],
    },
  },
  {
    id: 'berger', name: 'Frau Berger', title: 'Mathelehrerin', rating: 1200, style: 'solide', hue: 210,
    bio: 'Spielt sauber und erwartet das auch von dir.', depth: 8, candidates: 3, temp: 55, shallow: 0.1,
    voice: { pitch: 1.1, rate: 0.95 },
    lines: {
      greet: ['Guten Tag. Ich erwarte saubere Züge.', 'Handys aus, wir spielen Schach.'],
      check: ['Schach. Bitte mit Begründung antworten.'],
      capture: ['Logisch.', 'Das ergibt sich zwingend.'],
      userBlunder: ['Das war nicht durchgerechnet.', 'Setzen, sechs. Nur Spaß. Aber fast.'],
      botBlunder: ['Ein Rechenfehler. Das passiert mir sonst nie.'],
      win: ['Gut, aber da ist noch Luft nach oben.'],
      lose: ['Sehr gut. Eine glatte Eins.'],
      draw: ['Unentschieden. Ausgeglichene Leistung.'],
    },
  },
  {
    id: 'jin', name: 'Jin', title: 'Taktik-Junkie', rating: 1350, style: 'angriffslustig', hue: 50,
    bio: 'Löst 200 Puzzles am Tag. Sucht in jeder Stellung ein Opfer.', depth: 9, candidates: 3, temp: 40, shallow: 0.07,
    voice: { pitch: 1.05, rate: 1.15 },
    lines: {
      greet: ['Ich hoffe, deine Stellung hat Taktik. Ich liebe Taktik.'],
      check: ['Schach! Mal sehen, ob du das Muster kennst.'],
      capture: ['Kombination!', 'Das war ein Motiv. Hast du es erkannt?'],
      userBlunder: ['Gabel-Alarm.', 'Das ist ein Puzzle, und ich hab es gelöst.'],
      botBlunder: ['Mein Opfer war … zu kreativ.'],
      win: ['Taktik entscheidet. Immer.'],
      lose: ['Starke Verteidigung. Respekt.'],
      draw: ['Remis? Langweilig, aber okay.'],
    },
  },
  {
    id: 'ole', name: 'Ole', title: 'Die Mauer', rating: 1500, style: 'solide', hue: 100,
    bio: 'Verteidigt alles. Du musst ihn wirklich knacken.', depth: 10, candidates: 2, temp: 35, shallow: 0.06,
    voice: { pitch: 0.85, rate: 0.9 },
    lines: {
      greet: ['Moin.', 'Na dann. Versuch dein Glück.'],
      check: ['Schach.'],
      capture: ['Hm.', 'Genommen.'],
      userBlunder: ['Das nehm ich gern.'],
      botBlunder: ['Hm. Unschön.'],
      win: ['Gut gespielt. Bis zum nächsten Mal.'],
      lose: ['Du hast die Mauer geknackt. Stark.'],
      draw: ['Remis. Wie immer.'],
    },
  },
  {
    id: 'lindqvist', name: 'Professor Lindqvist', title: 'Schachtheoretiker', rating: 1700, style: 'solide', hue: 240,
    bio: 'Kennt jede Struktur. Spielt positionell und straft Schwächen langsam ab.', depth: 12, candidates: 2, temp: 18, shallow: 0.02,
    voice: { pitch: 0.75, rate: 0.85 },
    lines: {
      greet: ['Willkommen. Achten Sie auf Ihre Bauernstruktur.'],
      check: ['Schach. Ein logischer Zug.'],
      capture: ['Die Struktur erlaubt das.', 'Wie bei Nimzowitsch beschrieben.'],
      userBlunder: ['Ein taktisches Versehen. Lehrreich.'],
      botBlunder: ['Ah. Eine Ungenauigkeit meinerseits.'],
      win: ['Studieren Sie diese Partie. Sie ist lehrreich.'],
      lose: ['Ausgezeichnet. Sie haben den Plan verstanden.'],
      draw: ['Ein gerechtes Remis.'],
    },
  },
  {
    id: 'vega', name: 'Vega', title: 'Turnierprofi', rating: 1950, style: 'ausgewogen', hue: 170,
    bio: 'Spielt jedes Wochenende Turniere. Macht kaum Fehler.', depth: 14, candidates: 2, temp: 8, shallow: 0,
    voice: { pitch: 1.1, rate: 1.05 },
    lines: {
      greet: ['Viel Erfolg. Ich schenke nichts her.'],
      check: ['Schach.'],
      capture: ['Erwartet.'],
      userBlunder: ['Das war zu viel.'],
      botBlunder: ['Okay, das war unpräzise.'],
      win: ['Gute Partie trotzdem.'],
      lose: ['Wow. Sehr stark gespielt.'],
      draw: ['Remis. Solide Leistung.'],
    },
  },
  {
    id: 'omega', name: 'Omega', title: 'Die Maschine', rating: 2300, style: 'solide', hue: 200,
    bio: 'Volle Engine-Stärke. Nur zum Staunen und Leiden.', depth: 18, candidates: 1, temp: 0, shallow: 0,
    voice: { pitch: 0.5, rate: 0.9 },
    lines: {
      greet: ['Berechnung gestartet.'],
      check: ['Schach. Wahrscheinlichkeit für Matt steigt.'],
      capture: ['Material optimiert.'],
      userBlunder: ['Fehler erkannt. Wird ausgenutzt.'],
      botBlunder: ['Unerwartete Abweichung.'],
      win: ['Ergebnis wie berechnet.'],
      lose: ['Fehler im System. Gratulation, Mensch.'],
      draw: ['Gleichgewicht erreicht.'],
    },
  },
]

/** Alte Bezeichnung, damit bestehender Code weiter funktioniert. */
export const BOT_LEVELS = BOTS

const cpOf = (s: Score): number => ('mate' in s ? (s.mate > 0 ? 10000 - s.mate : -10000 - s.mate) : s.cp)

/** Wählt aus Kandidaten mit Softmax über die Bewertung; Stil gibt kleine Boni. */
export function chooseCandidate(cands: { move: string; cp: number; capture: boolean; check: boolean }[], bot: Pick<BotLevel, 'temp' | 'style'>, random = Math.random): string {
  if (!cands.length) throw new Error('keine Kandidaten')
  if (bot.temp <= 0 || cands.length === 1) return cands[0].move
  const bonus = (c: (typeof cands)[number]) =>
    (bot.style === 'gierig' && c.capture ? 60 : 0) + (bot.style === 'angriffslustig' && c.check ? 70 : 0) + (bot.style === 'chaotisch' ? 0 : 0)
  const best = Math.max(...cands.map((c) => c.cp + bonus(c)))
  // Mattgefahren nicht „zufällig“ übersehen, wenn der Bot sie bei voller Tiefe sieht: sehr schlechte Züge stark abwerten.
  const weights = cands.map((c) => Math.exp(Math.max(-30, (c.cp + bonus(c) - best) / bot.temp)))
  const sum = weights.reduce((s, w) => s + w, 0)
  let r = random() * sum
  for (let i = 0; i < cands.length; i++) {
    r -= weights[i]
    if (r <= 0) return cands[i].move
  }
  return cands[cands.length - 1].move
}

export async function botMove(fen: string, bot: BotLevel, engine: ChessEngine, random = Math.random): Promise<string | null> {
  const c = new Chess(fen)
  const legal = c.moves({ verbose: true })
  if (!legal.length) return null
  const shallow = random() < bot.shallow
  const depth = shallow ? 1 : bot.depth
  const multi = Math.min(legal.length, shallow ? Math.max(3, bot.candidates) : bot.candidates)
  const ev = await engine.evaluate(fen, depth, multi)
  const lines = ev.lines?.length ? ev.lines : [{ score: ev.score, pv: ev.bestMove ? [ev.bestMove] : [], depth: ev.depth }]
  const cands = lines
    .filter((l) => l.pv[0])
    .map((l) => {
      const m = legal.find((x) => `${x.from}${x.to}${x.promotion ?? ''}` === l.pv[0])
      return { move: l.pv[0], cp: cpOf(l.score), capture: !!m?.captured, check: !!m && (m.san.includes('+') || m.san.includes('#')) }
    })
  if (!cands.length) return ev.bestMove
  return chooseCandidate(bot.blindToGifts ? overlookGifts(cands, bot.blindToGifts, random) : cands, bot, random)
}

// Eigene Bot-Elo: steigt und fällt mit den Ergebnissen gegen die Bots.
export interface BotRecord { elo: number; games: number; history: { bot: string; result: number; elo: number; at: number }[]; beaten: string[] }

export async function getBotRecord(): Promise<BotRecord> {
  const raw = await getSetting('botRecord')
  return raw ? JSON.parse(raw) : { elo: 600, games: 0, history: [], beaten: [] }
}

export function updateElo(elo: number, opp: number, result: number, games: number): number {
  const k = games < 10 ? 40 : 24
  const expected = 1 / (1 + 10 ** ((opp - elo) / 400))
  return Math.round(elo + k * (result - expected))
}

export async function recordBotGame(bot: BotLevel, result: number): Promise<BotRecord> {
  const r = await getBotRecord()
  r.elo = Math.max(100, updateElo(r.elo, bot.rating, result, r.games))
  r.games++
  r.history = [...r.history, { bot: bot.id, result, elo: r.elo, at: Date.now() }].slice(-200)
  if (result === 1 && !r.beaten.includes(bot.id)) r.beaten.push(bot.id)
  await setSetting('botRecord', JSON.stringify(r))
  return r
}

/** Der passende nächste Gegner: der schwächste Bot, der noch etwas stärker ist als du. */
export function recommendedBot(elo: number): BotLevel {
  return BOTS.find((b) => b.rating >= elo + 50) ?? BOTS[BOTS.length - 1]
}

export function botLine(bot: BotLevel, event: BotEvent, random = Math.random): string {
  const list = bot.lines[event]
  return list[Math.floor(random() * list.length)]
}

/**
 * Spiegel-Bot: Ist ein Schlagzug klar besser als jeder ruhige Zug (eine geschenkte Figur),
 * übersieht er ihn mit Wahrscheinlichkeit p. Genau dieser Fehler ist bei dir häufig.
 */
export function overlookGifts<T extends { cp: number; capture: boolean }>(cands: T[], p: number, random = Math.random): T[] {
  const quiet = cands.filter((c) => !c.capture)
  if (!quiet.length) return cands
  const bestQuiet = Math.max(...quiet.map((c) => c.cp))
  const gift = cands.some((c) => c.capture && c.cp - bestQuiet >= 150)
  return gift && random() < p ? quiet : cands
}

export interface MirrorInput {
  games: number
  rating: number
  blundersPerGame: number
  /** Anteil der Fehlerkarten „Gegnerfehler nicht bestraft“ */
  punishMissShare: number
}

const clampTo = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
const de1 = (x: number) => x.toFixed(1).replace('.', ',')

/** Ein Bot, der spielt wie du: Stärke, Patzerquote und übersehene Geschenke aus deinen Partien. Null unter 5 Partien. */
export function mirrorBot(m: MirrorInput): BotLevel | null {
  if (m.games < 5) return null
  const base = [...BOTS].sort((a, b) => Math.abs(a.rating - m.rating) - Math.abs(b.rating - m.rating))[0]
  return {
    ...base,
    id: 'mirror',
    name: 'Dein Spiegel',
    title: 'Spielt wie du',
    rating: Math.round(m.rating / 10) * 10,
    style: 'ausgewogen',
    hue: 45,
    shallow: clampTo(m.blundersPerGame / 8, 0.1, 0.6),
    blindToGifts: clampTo(m.punishMissShare * 2, 0.15, 0.7),
    bio: `Gebaut aus deinen letzten ${m.games} Partien: etwa ${de1(m.blundersPerGame)} grobe Fehler pro Partie und ${Math.round(m.punishMissShare * 100)} % verpasste Geschenke. Sieh seine Fehler und bestrafe sie.`,
    lines: {
      greet: ['Ich spiele wie du. Mal sehen, ob du meine Fehler siehst.'],
      check: ['Schach.'],
      capture: ['Genommen.'],
      userBlunder: ['Den Fehler kenne ich. Den mache ich auch oft.'],
      botBlunder: ['Typisch ich. Hast du es gesehen?', 'Das war mein Blunder-Check, der gefehlt hat.'],
      win: ['Gewonnen. Ich kenne deine Schwächen eben.'],
      lose: ['Du hast meine Fehler bestraft. Genau darum geht es.'],
      draw: ['Remis gegen dich selbst.'],
    },
  }
}

/** Spiegel-Bot aus den gespeicherten Partien (ohne Bot-Partien). */
export async function loadMirrorBot(): Promise<BotLevel | null> {
  const all = (await db.games.toArray()).filter((g) => !g.id.startsWith('local-') && g.analysis).sort((a, b) => a.endTime - b.endTime).slice(-20)
  if (all.length < 5) return null
  const ids = new Set(all.map((g) => g.id))
  const cards = (await db.cards.toArray()).filter((c) => ids.has(c.gameId) && !c.dismissed)
  const rated = all.filter((g) => g.rating > 0)
  return mirrorBot({
    games: all.length,
    rating: rated.length ? rated[rated.length - 1].rating : 600,
    blundersPerGame: all.reduce((a, g) => a + (g.analysis!.counts.blunder ?? 0), 0) / all.length,
    punishMissShare: cards.length ? cards.filter((c) => c.kind === 'missed_punish').length / cards.length : 0,
  })
}
