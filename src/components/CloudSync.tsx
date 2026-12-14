// Einstellungen: Geräte-Sync über GitHub und die Android-App.
import { useEffect, useState } from 'react'
import { connectCloud, disconnectCloud, subscribeCloud, syncCloud, TOKEN_URL, type CloudState } from '../lib/cloudsync'
import { inAndroidApp, openExternal } from '../lib/platform'

export const APK_URL = 'https://github.com/ElrYder987/zugzwang/releases/latest/download/zugzwang.apk'

function ago(t: number | undefined, now: number): string {
  if (!t) return 'noch nie'
  const s = Math.round((now - t) / 1000)
  if (s < 60) return 'gerade eben'
  const m = Math.round(s / 60)
  if (m < 60) return `vor ${m} Min.`
  const h = Math.round(m / 60)
  if (h < 24) return `vor ${h} Std.`
  return new Date(t).toLocaleDateString('de-DE')
}

export function CloudSync() {
  const [s, setS] = useState<CloudState>({ connected: false, phase: 'off' })
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now)
  useEffect(() => subscribeCloud(setS), [])
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(t)
  }, [])

  const connect = async () => {
    setBusy(true)
    setError(null)
    try {
      await connectCloud(token, inAndroidApp() ? 'Android-App' : navigator.userAgent.includes('Mobile') ? 'Handy-Browser' : 'Browser')
      setToken('')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="data-backup cloud-sync">
      <h3>Geräte-Sync</h3>
      {s.connected ? (
        <>
          <p className="muted">
            Verbunden mit GitHub{s.login ? <> als <b>{s.login}</b></> : null}. Fortschritt, Fehlerkarten, Partien und Analysen werden automatisch mit deinen anderen Geräten abgeglichen.
          </p>
          <p className="cloud-sync__status">
            {s.phase === 'syncing' ? 'Gleiche ab …' : `Zuletzt abgeglichen: ${ago(s.lastSync, now)}`}
          </p>
          {s.phase === 'error' && s.message && <p className="feedback bad">{s.message}</p>}
          <div className="row">
            <button className="secondary" disabled={s.phase === 'syncing'} onClick={() => void syncCloud()}>Jetzt abgleichen</button>
            <button className="link" onClick={disconnectCloud}>Auf diesem Gerät trennen</button>
          </div>
        </>
      ) : (
        <>
          <p className="muted">
            Damit Handy-App und Website denselben Stand haben, legt Zugzwang deinen Trainingsstand privat in deinem GitHub-Konto ab. Kostenlos, ohne neues Konto. Einmal pro Gerät:
          </p>
          <ol className="cloud-sync__steps">
            <li>
              <button className="secondary" onClick={() => openExternal(TOKEN_URL)}>Schlüssel bei GitHub erstellen</button>
              <small>Der Haken bei „gist“ ist schon gesetzt. Bei „Expiration“ <b>No expiration</b> wählen, unten auf <b>Generate token</b> tippen und den Schlüssel (beginnt mit ghp_) kopieren.</small>
            </li>
            <li>
              <div className="row">
                <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="ghp_…" aria-label="GitHub-Schlüssel" autoComplete="off" spellCheck={false} />
                <button className="primary" disabled={busy || !token.trim()} onClick={() => void connect()}>{busy ? 'Verbinde …' : 'Verbinden'}</button>
              </div>
            </li>
          </ol>
          {error && <p className="feedback bad">{error}</p>}
        </>
      )}
      {!inAndroidApp() && (
        <>
          <h3 style={{ marginTop: 20 }}>Android-App</h3>
          <p className="muted">
            Die App lädt immer die aktuelle Version von Zugzwang, Updates kommen also von allein. Auf dem Handy herunterladen, öffnen und die Installation erlauben.
          </p>
          <div className="row">
            <button className="secondary" onClick={() => { location.href = APK_URL }}>App herunterladen (APK)</button>
          </div>
        </>
      )}
    </section>
  )
}
