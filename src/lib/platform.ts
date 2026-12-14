// Erkennung der Android-App (WebView-Hülle in android/) und Brücke zu ihren Funktionen.

interface AndroidBridge {
  /** Öffnet eine Adresse im normalen Browser des Handys */
  openExternal(url: string): void
  /** Speichert Text als Datei im Download-Ordner; gibt den Dateinamen zurück oder "" bei Fehler */
  saveFile(name: string, mime: string, text: string): string
  /** Versionsnummer der App (versionCode) */
  version(): number
}

declare global {
  interface Window { ZugzwangAndroid?: AndroidBridge }
}

export function androidBridge(): AndroidBridge | undefined {
  return typeof window !== 'undefined' ? window.ZugzwangAndroid : undefined
}

export function inAndroidApp(): boolean {
  return !!androidBridge() || (typeof navigator !== 'undefined' && navigator.userAgent.includes('ZugzwangApp'))
}

/** Öffnet eine Adresse außerhalb der App (in der App: im Handy-Browser, sonst in einem neuen Tab). */
export function openExternal(url: string): void {
  const b = androidBridge()
  if (b) b.openExternal(url)
  else window.open(url, '_blank', 'noopener')
}
