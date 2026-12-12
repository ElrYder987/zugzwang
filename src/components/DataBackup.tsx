// Sichern und Wiederherstellen aller Daten als JSON-Datei.
import { useRef, useState } from 'react'
import { backupSummary, exportBackup, importBackup, parseBackup, type Backup } from '../lib/backup'

export function DataBackup() {
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, setPending] = useState<Backup | null>(null)

  const download = async () => {
    const b = await exportBackup()
    const url = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `zugzwang-sicherung-${b.at.slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setMsg({ ok: true, text: `Gesichert: ${backupSummary(b)}.` })
  }

  const pick = async (f: File | undefined) => {
    if (!f) return
    try {
      setPending(parseBackup(await f.text()))
      setMsg(null)
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    }
    if (file.current) file.current.value = ''
  }

  const restore = async () => {
    if (!pending) return
    await importBackup(pending)
    setPending(null)
    location.reload()
  }

  return (
    <section className="data-backup">
      <h3>Deine Daten</h3>
      <p className="muted">Alles liegt nur in diesem Browser. Sichere es ab und zu, damit dein Fortschritt beim Gerätewechsel oder Löschen des Browserspeichers nicht verloren geht.</p>
      <div className="row">
        <button className="secondary" onClick={download}>Sicherung herunterladen</button>
        <button className="link" onClick={() => file.current?.click()}>Sicherung einspielen</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      {pending && (
        <div className="feedback">
          <p>Einspielen ersetzt alle aktuellen Daten durch: {backupSummary(pending)}.</p>
          <div className="row">
            <button className="secondary" onClick={restore}>Ersetzen</button>
            <button className="link" onClick={() => setPending(null)}>Abbrechen</button>
          </div>
        </div>
      )}
      {msg && <p className={msg.ok ? 'muted' : 'feedback bad'}>{msg.text}</p>}
    </section>
  )
}
