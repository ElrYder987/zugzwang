// Einstellungen für Brett und Figuren, mit Live-Vorschau.
import { useState } from 'react'
import { Board } from '../components/Board'
import { BOARDS, getLook, PIECE_SETS, setLook, type Look as LookT } from '../lib/theme'
import { APP_BUILD, APP_VERSION } from '../lib/version'
import { DataBackup } from '../components/DataBackup'
import { CloudSync } from '../components/CloudSync'
import { playSound, setSoundOn, setSoundVolume, soundOn, soundVolume } from '../lib/sound'

const PREVIEW = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 1 5'

export function Look() {
  const [look, setState] = useState<LookT>(getLook)
  const [sound, setSound] = useState(soundOn)
  const [vol, setVol] = useState(soundVolume)
  const change = (l: LookT) => {
    setLook(l)
    setState(l)
  }
  return (
    <div className="train">
      <div className="train-board look-preview">
        <Board fen={PREVIEW} orientation="white" lastMove={['d2', 'd3']} />
      </div>
      <aside className="panel train-side">
        <h2>Brett, Figuren und Klang</h2>
        <label className="sound-toggle">
          <input type="checkbox" checked={sound} onChange={(e) => { setSoundOn(e.target.checked); setSound(e.target.checked) }} />
          <span className="sound-toggle__track"><i /></span>
          <span><b>{sound ? 'Klang an' : 'Klang aus'}</b><small>Zuggeräusche, Ton bei richtiger und falscher Lösung, Rangaufstieg</small></span>
        </label>
        {sound && (
          <label className="sound-volume">
            <span>Lautstärke</span>
            <input type="range" min={0} max={1} step={0.05} value={vol} onChange={(e) => { const v = Number(e.target.value); setVol(v); setSoundVolume(v) }} onPointerUp={() => playSound('move')} onKeyUp={() => playSound('move')} />
          </label>
        )}
        <h3 style={{ marginTop: 16 }}>Figuren</h3>
        <div className="piece-grid">
          {PIECE_SETS.map((p) => (
            <button key={p.id} className={`look-choice ${look.pieces === p.id ? 'on' : ''}`} title={p.credit} onClick={() => change({ ...look, pieces: p.id })}>
              {p.id === 'cburnett' ? <span className="look-cburnett" /> : <img src={`${import.meta.env.BASE_URL}pieces/${p.id}/wN.svg`} alt="" />}
              {p.name}
            </button>
          ))}
        </div>
        <h3 style={{ marginTop: 16 }}>Brett</h3>
        <div className="board-grid">
          {BOARDS.map((b) => (
            <button
              key={b.id}
              className={`board-swatch ${look.board === b.id ? 'on' : ''}`}
              style={{ background: `conic-gradient(${b.dark} 0 25%, ${b.light} 0 50%, ${b.dark} 0 75%, ${b.light} 0) 0 0 / 50% 50%` }}
              onClick={() => change({ ...look, board: b.id })}
              title={b.name}
              aria-label={b.name}
            ><span>{b.name}</span></button>
          ))}
        </div>
        <p className="muted" style={{ marginTop: 16 }}>
          Figuren: {PIECE_SETS.find((p) => p.id === look.pieces)?.credit}, über das Lichess-Projekt.
        </p>
        <CloudSync />
        <DataBackup />
        <p className="muted app-version">Zugzwang v{APP_VERSION} · Stand {APP_BUILD} UTC</p>
      </aside>
    </div>
  )
}
