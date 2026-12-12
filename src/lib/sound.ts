// Klang: Zug-, Schlag- und Rückmeldegeräusche über die Web Audio API. Abschaltbar, mit Lautstärke.
export type SoundName = 'move' | 'capture' | 'check' | 'good' | 'bad' | 'levelup'

const KEY = 'zugzwang-sound'
let ctx: AudioContext | null = null

export function soundOn(): boolean {
  return localStorage.getItem(KEY) !== 'off'
}
export function setSoundOn(on: boolean) {
  localStorage.setItem(KEY, on ? 'on' : 'off')
  if (on) playSound('good')
}

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Holzig-dumpfer Klopfer wie eine Figur, die auf das Brett gesetzt wird. */
function knock(a: AudioContext, t: number, gain: number, freq: number) {
  const len = 0.09
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * len), a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4)
  const src = a.createBufferSource()
  src.buffer = buf
  const bp = a.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = freq
  bp.Q.value = 2.2
  const g = a.createGain()
  g.gain.setValueAtTime(gain, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + len)
  src.connect(bp).connect(g).connect(a.destination)
  src.start(t)
  // tiefer Körper
  const o = a.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(freq / 6, t)
  o.frequency.exponentialRampToValueAtTime(freq / 10, t + 0.06)
  const og = a.createGain()
  og.gain.setValueAtTime(gain * 0.5, t)
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.07)
  o.connect(og).connect(a.destination)
  o.start(t)
  o.stop(t + 0.08)
}

function tone(a: AudioContext, t: number, freq: number, dur: number, gain = 0.12, type: OscillatorType = 'triangle') {
  const o = a.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  const g = a.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

// Echte Aufnahmen (Lichess-Standardklänge, AGPLv3+, siehe public/sounds/README.md).
const FILES: Partial<Record<SoundName, string>> = { move: 'move', capture: 'capture', check: 'move', good: 'confirm', bad: 'error', levelup: 'notify' }
const buffers = new Map<string, Promise<AudioBuffer | null>>()

function load(a: AudioContext, file: string): Promise<AudioBuffer | null> {
  let p = buffers.get(file)
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}sounds/${file}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => a.decodeAudioData(b))
      .catch(() => null)
    buffers.set(file, p)
  }
  return p
}

export function soundVolume(): number {
  const v = Number(localStorage.getItem(KEY + '-vol') ?? '0.8')
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.8
}
export function setSoundVolume(v: number) {
  localStorage.setItem(KEY + '-vol', String(v))
}

export function playSound(name: SoundName) {
  if (!soundOn()) return
  const a = audio()
  if (!a) return
  const vol = soundVolume()
  const file = FILES[name]
  const t = a.currentTime + 0.005
  if (file) {
    void load(a, file).then((buf) => {
      if (!buf) return fallback(a, name, a.currentTime + 0.005)
      const src = a.createBufferSource()
      src.buffer = buf
      const g = a.createGain()
      g.gain.value = vol
      src.connect(g).connect(a.destination)
      src.start()
      if (name === 'check') tone(a, a.currentTime + 0.04, 880, 0.16, 0.05 * vol, 'sine')
      if (name === 'levelup') [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(a, a.currentTime + 0.15 + i * 0.09, f, i === 3 ? 0.45 : 0.14, 0.09 * vol))
    })
    return
  }
  fallback(a, name, t)
}

/** Ersatz, falls eine Datei nicht lädt: synthetische Klänge. */
function fallback(a: AudioContext, name: SoundName, t: number) {
  switch (name) {
    case 'move': knock(a, t, 0.55, 1300); break
    case 'capture': knock(a, t, 0.7, 900); knock(a, t + 0.045, 0.45, 1600); break
    case 'check': knock(a, t, 0.55, 1300); tone(a, t + 0.03, 880, 0.18, 0.07, 'sine'); break
    case 'good': tone(a, t, 659.3, 0.14); tone(a, t + 0.09, 987.8, 0.26); break
    case 'bad': tone(a, t, 220, 0.18, 0.1, 'sawtooth'); tone(a, t + 0.1, 185, 0.22, 0.08, 'sawtooth'); break
    case 'levelup': [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(a, t + i * 0.09, f, i === 3 ? 0.5 : 0.16, 0.12)); break
  }
}

/** Welches Geräusch passt zum Übergang von einer Stellung zur nächsten? */
export function soundForFen(prevFen: string | null, fen: string): SoundName | null {
  if (!prevFen || prevFen === fen) return null
  const count = (f: string) => (f.split(' ')[0].match(/[a-zA-Z]/g) ?? []).length
  const board = (f: string) => f.split(' ')[0]
  if (board(prevFen) === board(fen)) return null
  // Nur echte Einzelzüge vertonen, keine Sprünge (z. B. Partie-Ende/Anfang).
  const diff = Math.abs(count(prevFen) - count(fen))
  if (diff > 1) return null
  return count(fen) < count(prevFen) ? 'capture' : 'move'
}
