// Rangleiter: alle Ränge von Bauer I bis Großmeister, wo man steht und wie man XP sammelt.
import { useEffect, useState, type CSSProperties } from 'react'
import { getProgress, GM_LEVEL, levelOf, rankOf, RANKS, xpForLevel } from '../lib/progress'

const fmt = (n: number) => n.toLocaleString('de-DE').replace(/\./g, ' ')
const ROMAN = ['I', 'II', 'III']
const piece = (p: string) => `${import.meta.env.BASE_URL}pieces/celtic/${p}.svg`

const TIERS: { name: string; art: string; color: string; motto: string }[] = [
  { name: 'Bauer', art: 'wP', color: 'var(--area-brettblick)', motto: 'Jeder fängt hier an. Regeln sitzen, jetzt kommt der Blick fürs Brett.' },
  { name: 'Springer', art: 'wN', color: 'var(--area-taktik)', motto: 'Du siehst Gabeln und hängende Figuren immer öfter.' },
  { name: 'Läufer', art: 'wB', color: 'var(--area-eroeffnung)', motto: 'Lange Diagonalen, klare Eröffnungen, weniger Patzer.' },
  { name: 'Turm', art: 'wR', color: 'var(--area-endspiel)', motto: 'Offene Linien und saubere Endspiele.' },
  { name: 'Dame', art: 'wQ', color: 'var(--area-fehler)', motto: 'Kombinationen über mehrere Züge werden normal.' },
  { name: 'König', art: 'wK', color: 'var(--brass)', motto: 'Fast oben. Du spielst mit Plan statt mit Hoffnung.' },
]

const WAYS: { emo: string; what: string; xp: string }[] = [
  { emo: '🧩', what: 'Puzzle gelöst', xp: '+10' },
  { emo: '🃏', what: 'Eigener Fehler geübt', xp: '+15' },
  { emo: '📖', what: 'Eröffnungslinie sauber', xp: '+15' },
  { emo: '🔍', what: 'Partie analysiert', xp: '+15' },
  { emo: '👀', what: 'Brettblick-Runde', xp: '+10–30' },
  { emo: '⚔️', what: 'Partie gegen den Bot', xp: '+20–40' },
  { emo: '🎓', what: 'Lektion abgeschlossen', xp: '+50' },
  { emo: '✅', what: 'Heutige Einheit fertig', xp: '+50' },
  { emo: '🏁', what: 'Kapiteltest bestanden', xp: '+100' },
]

export function Ranks() {
  const [xp, setXp] = useState<number | null>(null)
  useEffect(() => { getProgress().then((p) => setXp(p.xp)) }, [])
  if (xp === null) return null

  const lvl = levelOf(xp)
  const level = Math.min(lvl.level, GM_LEVEL)
  const isGm = lvl.level >= GM_LEVEL
  const tierIdx = isGm ? TIERS.length : Math.floor((level - 1) / 3)
  const nextTierLevel = isGm ? GM_LEVEL : (tierIdx + 1) * 3 + 1
  const toGm = Math.max(0, xpForLevel(GM_LEVEL) - xp)
  // Linie läuft bis zum Punkt des aktuellen Rangs (Punkte sind gleichmäßig verteilt).
  const roadPct = isGm ? 100 : (100 * (tierIdx + 0.5)) / (TIERS.length + 1)
  const cur = TIERS[tierIdx]

  return (
    <div className="ranks">
      <section className="ranks-hero" style={{ '--tier': cur?.color ?? 'var(--brass)' } as CSSProperties}>
        <div>
          <span className="eyebrow">Deine Rangleiter</span>
          <h1>{rankOf(lvl.level)}</h1>
          <p>
            {fmt(xp)} XP · Level {lvl.level}
            {!isGm && <> · noch <b>{fmt(lvl.needed - lvl.into)} XP</b> bis {rankOf(lvl.level + 1)}</>}
          </p>
          {!isGm && (
            <div className="ranks-hero__bar" aria-label="Fortschritt zum nächsten Level">
              <i style={{ width: `${(100 * lvl.into) / lvl.needed}%` }} />
            </div>
          )}
          <p className="ranks-hero__small">
            {isGm ? 'Ganz oben. Ränge fallen nie wieder, nur XP kommen dazu.' : <>Nächster großer Schritt: <b>{nextTierLevel >= GM_LEVEL ? 'Großmeister' : `${RANKS[tierIdx + 1]} I`}</b> ab {fmt(xpForLevel(nextTierLevel))} XP. Ränge steigen nur, sie fallen nie.</>}
          </p>
        </div>
        <img className="ranks-hero__art" src={piece(cur?.art ?? 'wK')} alt="" />
      </section>

      <section className="ranks-road" aria-label="Alle Ränge">
        <div className="ranks-road__track"><i style={{ height: `${roadPct}%` }} /></div>
        {TIERS.map((t, i) => {
          const state = i < tierIdx ? 'done' : i === tierIdx ? 'now' : 'locked'
          return (
            <article key={t.name} className={`rank-tier rank-tier--${state}`} style={{ '--tier': t.color, '--i': i } as CSSProperties}>
              <img className="rank-tier__art" src={piece(t.art)} alt="" />
              <div className="rank-tier__body">
                <div className="rank-tier__head">
                  <h2>{t.name}</h2>
                  {state === 'done' && <span className="rank-tier__tag">✓ geschafft</span>}
                  {state === 'now' && <span className="rank-tier__tag rank-tier__tag--now">📍 Du bist hier</span>}
                  {state === 'locked' && <span className="rank-tier__tag">🔒 ab {fmt(xpForLevel(i * 3 + 1))} XP</span>}
                </div>
                <p>{t.motto}</p>
                <div className="rank-steps">
                  {ROMAN.map((r, k) => {
                    const l = i * 3 + k + 1
                    const s = l < level ? 'done' : l === level ? 'now' : 'locked'
                    return (
                      <span key={r} className={`rank-step rank-step--${s}`}>
                        <b>{t.name} {r}</b>
                        <small>{l === 1 ? 'Start' : `ab ${fmt(xpForLevel(l))} XP`}</small>
                      </span>
                    )
                  })}
                </div>
              </div>
            </article>
          )
        })}
        <article className={`rank-tier rank-tier--gm rank-tier--${isGm ? 'now' : 'locked'}`} style={{ '--i': TIERS.length } as CSSProperties}>
          <div className="rank-tier__crown" aria-hidden="true">👑</div>
          <div className="rank-tier__body">
            <div className="rank-tier__head">
              <h2>Großmeister</h2>
              <span className={`rank-tier__tag ${isGm ? 'rank-tier__tag--now' : ''}`}>{isGm ? '🏆 Erreicht' : `noch ${fmt(toGm)} XP`}</span>
            </div>
            <p>Der Gipfel. Ab {fmt(xpForLevel(GM_LEVEL))} XP. Wer hier steht, hat jeden Tag ein bisschen trainiert.</p>
          </div>
        </article>
      </section>

      <section className="panel ranks-ways">
        <span className="eyebrow">So sammelst du XP</span>
        <div className="ranks-ways__grid">
          {WAYS.map((w) => (
            <div key={w.what} className="ranks-way">
              <span className="ranks-way__emo">{w.emo}</span>
              <span>{w.what}</span>
              <b>{w.xp}</b>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
