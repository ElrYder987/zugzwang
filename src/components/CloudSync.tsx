// Einstellungen: Geräte-Sync über GitHub und die Android-App.
// Einrichtung: einmal am PC mit einem GitHub-Schlüssel verbinden, das Handy dann per QR-Code koppeln.
import { useEffect, useMemo, useRef, useState } from 'react'
import qrcode from 'qrcode-generator'
import { clearPairToken, connectCloud, disconnectCloud, pairLink, pendingPairToken, subscribeCloud, syncCloud, TOKEN_URL, type CloudState } from '../lib/cloudsync'
import { androidBridge, APK_URL, appPairIntent, inAndroidApp, inAndroidBrowser, openExternal } from '../lib/platform'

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

const isPhone = () => inAndroidApp() || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
const deviceName = () => (inAndroidApp() ? 'Android-App' : isPhone() ? 'Handy-Browser' : 'Browser')

function Qr({ text }: { text: string }) {
  const svg = useMemo(() => {
    const q = qrcode(0, 'M')
    q.addData(text)
    q.make()
    return q.createSvgTag({ cellSize: 6, margin: 3, scalable: true })
  }, [text])
  return <div className="cloud-sync__qr" dangerouslySetInnerHTML={{ __html: svg }} />
}

export function CloudSync() {
  const [s, setS] = useState<CloudState>({ connected: false, phase: 'off' })
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now)
  const [showQr, setShowQr] = useState(false)
  const [pair, setPair] = useState<string | null>(pendingPairToken)
  useEffect(() => subscribeCloud(setS), [])
  useEffect(() => {
    const onFail = (e: Event) => { const m = (e as CustomEvent<string>).detail; if (m) setError(m) }
    window.addEventListener('zugzwang-scan-failed', onFail)
    return () => window.removeEventListener('zugzwang-scan-failed', onFail)
  }, [])
  // Nach dem Scannen direkt zum Verbinden springen, nicht erst an den Brettfarben vorbei.
  const pairRef = useRef<HTMLElement>(null)
  useEffect(() => { if (pair) pairRef.current?.scrollIntoView({ block: 'center' }) }, [pair])
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(t)
  }, [])

  const connect = async (t: string) => {
    setBusy(true)
    setError(null)
    try {
      await connectCloud(t, deviceName())
      setToken('')
      clearPairToken()
      setPair(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  // In der App (oder am PC) verbindet ein Kopplungs-Link sofort. Im Handy-Browser wird gefragt (App oder Browser).
  const autoPair = !!pair && !inAndroidBrowser()
  useEffect(() => {
    if (!autoPair || !pair) return
    if (s.connected) { clearPairToken(); setPair(null); return }
    void connect(pair)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPair])

  if (pair) {
    return (
      <section ref={pairRef} className="data-backup cloud-sync">
        <h3>Gerät verbinden</h3>
        {inAndroidBrowser() ? (
          <>
            <p className="muted">Du hast den QR-Code vom PC gescannt. Öffne ihn in der Zugzwang-App, dann hat sie sofort deinen Stand.</p>
            <div className="row">
              <button className="primary" onClick={() => { location.href = appPairIntent(pair) }}>In der App öffnen</button>
              <button className="link" disabled={busy} onClick={() => void connect(pair)}>Lieber hier im Browser</button>
            </div>
            <p className="muted"><small>Noch keine App? „In der App öffnen“ lädt sie herunter. Nach dem Installieren den QR-Code noch einmal scannen.</small></p>
          </>
        ) : (
          <p className="cloud-sync__status">{error ? 'Verbinden hat nicht geklappt.' : 'Verbinde dieses Gerät …'}</p>
        )}
        {error && <p className="feedback bad">{error}</p>}
      </section>
    )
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
            {!isPhone() && <button className="primary" onClick={() => setShowQr((v) => !v)}>{showQr ? 'QR-Code ausblenden' : 'Handy verbinden'}</button>}
            <button className="secondary" disabled={s.phase === 'syncing'} onClick={() => void syncCloud()}>Jetzt abgleichen</button>
          </div>
          {showQr && pairLink() && (
            <div className="cloud-sync__pair">
              <Qr text={pairLink()!} />
              <p className="muted">
                Öffne am Handy die <b>Zugzwang-App</b>, tipp aufs Zahnrad und dann auf <b>QR-Code vom PC scannen</b>. Halte die Kamera auf diesen Code. Fertig.
                <small>Der Code enthält deinen Sync-Schlüssel. Zeig ihn niemandem sonst.</small>
              </p>
            </div>
          )}
          <button className="link" onClick={disconnectCloud}>Auf diesem Gerät trennen</button>
        </>
      ) : (
        <>
          {androidBridge()?.scanQr ? (
            <>
              <p className="muted">Am PC: Zahnrad → Geräte-Sync → <b>Handy verbinden</b>. Dann hier den QR-Code scannen.</p>
              <div className="row">
                <button className="primary" onClick={() => { setError(null); androidBridge()?.scanQr?.() }}>QR-Code vom PC scannen</button>
              </div>
            </>
          ) : inAndroidApp() ? (
            <>
              <p className="muted">Lade die neue App-Version. Damit scannst du den QR-Code vom PC direkt hier in der App.</p>
              <div className="row">
                <button className="primary" onClick={() => openExternal(APK_URL)}>Neue App-Version laden</button>
              </div>
            </>
          ) : isPhone() ? (
            <p className="muted">
              <b>Am einfachsten:</b> Am PC unter Zahnrad → Geräte-Sync verbinden, dort auf <b>Handy verbinden</b> klicken und den QR-Code mit der Handy-Kamera scannen.
            </p>
          ) : (
            <p className="muted">
              Damit Handy und PC denselben Stand haben, legt Zugzwang deinen Trainingsstand privat in deinem GitHub-Konto ab. Kostenlos, ohne neues Konto. Einmal hier am PC einrichten, das Handy koppelst du danach per QR-Code.
            </p>
          )}
          <details className="cloud-sync__manual" open={!isPhone()}>
            <summary>{isPhone() ? 'Oder: Link oder Schlüssel einfügen' : 'Einrichten'}</summary>
            <ol className="cloud-sync__steps">
              <li>
                <button className="secondary" onClick={() => openExternal(TOKEN_URL)}>Schlüssel bei GitHub erstellen</button>
                <small>Der Haken bei „gist“ ist schon gesetzt. Bei „Expiration“ <b>No expiration</b> wählen, unten auf <b>Generate token</b> klicken und den Schlüssel (beginnt mit ghp_) kopieren.</small>
              </li>
              <li>
                <div className="row">
                  <input value={token} onChange={(e) => setToken(e.target.value)} placeholder={isPhone() ? 'Link vom PC oder ghp_…' : 'ghp_…'} aria-label="GitHub-Schlüssel" autoComplete="off" spellCheck={false} />
                  <button className="primary" disabled={busy || !token.trim()} onClick={() => void connect(token)}>{busy ? 'Verbinde …' : 'Verbinden'}</button>
                </div>
              </li>
            </ol>
          </details>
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
