// Rückmeldung und Aktionen für Übungspartien gegen Stockfish (Stellungen weiterspielen, Lektionen).
import type { ReactNode } from 'react'
import { fmtCp } from '../lib/goals'
import type { Culprit, PlayResult } from './PlayVsEngine'

export function PlayFeedback({ result, retry, children }: { result: PlayResult | null; retry: Culprit | null; children?: ReactNode }) {
  if (retry && !result) {
    return (
      <div className="feedback info">
        <p>Du stehst wieder vor <b>{retry.label}</b>. Der rote Pfeil zeigt ihn. Such einen besseren Zug.</p>
      </div>
    )
  }
  if (!result) return null
  const good = result.state === 'success'
  const c = result.culprit
  return (
    <div className={`feedback ${good ? 'good' : 'bad'}`}>
      <p>{result.reason}</p>
      {!good && c && (
        <p>
          Der teuerste Zug war <b>{c.label}</b>
          {c.before !== null && c.after !== null && c.before - c.after >= 50 ? ` (${fmtCp(c.before)} → ${fmtCp(c.after)})` : ''}.
        </p>
      )}
      {children}
    </div>
  )
}

export function PlayActions({ result, onTakeBack, onRestart }: { result: PlayResult | null; onTakeBack: () => void; onRestart: () => void }) {
  const failed = result?.state === 'failed' && !!result.culprit
  return (
    <div className="row pz-actions tr-actions">
      {failed && <button className="primary" onClick={onTakeBack}>Zug zurücknehmen</button>}
      <button className={failed ? 'link' : result && result.state !== 'success' ? 'primary' : 'secondary'} onClick={onRestart}>{result ? 'Von vorn' : 'Neu starten'}</button>
    </div>
  )
}
