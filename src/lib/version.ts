// Versionsnummer und Build-Zeit, damit man sieht, welche Fassung gerade läuft.
declare const __APP_VERSION__: string
declare const __APP_BUILD__: string
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev'
export const APP_BUILD: string = typeof __APP_BUILD__ === 'string' ? __APP_BUILD__ : ''
