// Erkennung der Android-App (WebView-Hülle in android/) und Brücke zu ihren Funktionen.

interface AndroidBridge {
  /** Öffnet eine Adresse im normalen Browser des Handys */
  openExternal(url: string): void
  /** Speichert Text als Datei im Download-Ordner; gibt den Dateinamen zurück oder "" bei Fehler */
  saveFile(name: string, mime: string, text: string): string
  /** Öffnet den QR-Scanner (ab App 1.7). Ein Kopplungs-Link wird direkt geladen; sonst kommt 'zugzwang-scan-failed'. */
  scanQr?(): void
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

export const APP_PACKAGE = 'io.github.elryder987.zugzwang.app'
export const APK_URL = 'https://github.com/ElrYder987/zugzwang/releases/latest/download/zugzwang.apk'

/** Android, aber im normalen Browser (nicht in der App). */
export function inAndroidBrowser(): boolean {
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent) && !inAndroidApp()
}

/** Link, der in Chrome die Zugzwang-App öffnet und ihr den Kopplungs-Schlüssel gibt (ohne App: Download). */
export function appPairIntent(token: string): string {
  return `intent://connect?t=${encodeURIComponent(token)}#Intent;scheme=zugzwang;package=${APP_PACKAGE};S.browser_fallback_url=${encodeURIComponent(APK_URL)};end`
}

/** Öffnet eine Adresse außerhalb der App (in der App: im Handy-Browser, sonst in einem neuen Tab). */
export function openExternal(url: string): void {
  const b = androidBridge()
  if (b) b.openExternal(url)
  else window.open(url, '_blank', 'noopener')
}
