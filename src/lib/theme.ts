// Brett- und Figurendesign: wählbar, gespeichert im Browser, zur Laufzeit als CSS eingespielt.
export const PIECE_SETS = [
  { id: 'celtic', name: 'Celtic', credit: 'Maurizio Monge, MIT' },
  { id: 'papercut', name: 'Papercut', credit: 'Nikolay Anzarov, CC BY 4.0' },
  { id: 'maestro', name: 'Maestro', credit: 'sadsnake1, CC BY-NC-SA 4.0' },
  { id: 'cardinal', name: 'Cardinal', credit: 'sadsnake1, CC BY-NC-SA 4.0' },
  { id: 'staunty', name: 'Staunty', credit: 'sadsnake1, CC BY-NC-SA 4.0' },
  { id: 'california', name: 'California', credit: 'Jerry S., CC BY-NC-SA 4.0' },
  { id: 'cburnett', name: 'Klassisch', credit: 'Colin M.L. Burnett, GPLv2+' },
] as const

export const BOARDS = [
  { id: 'zugzwang', name: 'Pergament und Schiefer', light: '#efe3c8', dark: '#5f7bb0' },
  { id: 'gruen', name: 'Grün', light: '#ebecd0', dark: '#739552' },
  { id: 'holz', name: 'Holz', light: '#f0d9b5', dark: '#b58863' },
  { id: 'blau', name: 'Blau', light: '#dee3e6', dark: '#8ca2ad' },
] as const

export type PieceSet = (typeof PIECE_SETS)[number]['id']
export type BoardTheme = (typeof BOARDS)[number]['id']
export interface Look { pieces: PieceSet; board: BoardTheme }

const KEY = 'zugzwang-look-v2'
const DEFAULT: Look = { pieces: 'celtic', board: 'zugzwang' }

export function getLook(): Look {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return {
      pieces: PIECE_SETS.some((p) => p.id === raw.pieces) ? raw.pieces : DEFAULT.pieces,
      board: BOARDS.some((b) => b.id === raw.board) ? raw.board : DEFAULT.board,
    }
  } catch {
    return DEFAULT
  }
}

const ROLES: Record<string, string> = { pawn: 'P', knight: 'N', bishop: 'B', rook: 'R', queen: 'Q', king: 'K' }

export function boardSvg(light: string, dark: string): string {
  let rects = ''
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) rects += `<rect x='${x}' y='${y}' width='1' height='1'/>`
  return `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8' shape-rendering='crispEdges'><rect width='8' height='8' fill='${encodeURIComponent(light)}'/><g fill='${encodeURIComponent(dark)}'>${rects}</g></svg>")`
}

export function lookCss(look: Look, base = import.meta.env.BASE_URL): string {
  const board = BOARDS.find((b) => b.id === look.board) ?? BOARDS[0]
  let css = `cg-board { background-image: ${boardSvg(board.light, board.dark)} !important; background-size: 100% 100%; }\n`
  // Die erste Koordinate liegt auf a1 (dunkles Feld), also hell beschriften und dann abwechseln.
  css += `.cg-wrap coords coord { color: ${board.light} !important; text-shadow: none !important; font-weight: 700; }\n`
  css += `.cg-wrap coords coord:nth-child(2n) { color: ${board.dark} !important; }\n`
  if (look.pieces !== 'cburnett') {
    for (const [role, letter] of Object.entries(ROLES))
      for (const [color, c] of [['white', 'w'], ['black', 'b']])
        css += `.cg-wrap piece.${role}.${color} { background-image: url('${base}pieces/${look.pieces}/${c}${letter}.svg'); }\n`
  }
  return css
}

export function applyLook(look = getLook()) {
  let el = document.getElementById('zugzwang-look') as HTMLStyleElement | null
  if (!el) {
    el = document.createElement('style')
    el.id = 'zugzwang-look'
    document.head.appendChild(el)
  }
  el.textContent = lookCss(look)
}

export function setLook(look: Look) {
  localStorage.setItem(KEY, JSON.stringify(look))
  applyLook(look)
}
