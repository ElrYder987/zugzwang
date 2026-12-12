// Eigenes Icon-Set aus dem Design-System (SVG mit currentColor), inline eingebettet.
const RAW = import.meta.glob('../icons/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const ICONS: Record<string, string> = Object.fromEntries(
  Object.entries(RAW).map(([path, svg]) => [path.replace(/^.*\/(.*)\.svg$/, '$1'), svg]),
)

export type IconName =
  | 'brettblick' | 'einstellungen' | 'endspiel' | 'eroeffnung' | 'falsch' | 'fehler' | 'flamme' | 'level'
  | 'pfeil-vor' | 'pfeil-zurueck' | 'review' | 'richtig' | 'taktik' | 'tipp' | 'training' | 'uebersicht' | 'xp'

export function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  return <span className={`zz-icon ${className}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] ?? '' }} />
}
