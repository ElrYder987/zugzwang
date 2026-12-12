// Lichtkegel unter der Maus: setzt --mx/--my auf der Karte, über der die Maus ist (für .panel und .tile in vivid.css).
export function installSpotlight() {
  if (typeof window === 'undefined' || !window.matchMedia('(hover: hover)').matches) return
  let raf = 0
  window.addEventListener('pointermove', (e) => {
    if (raf) return
    raf = requestAnimationFrame(() => {
      raf = 0
      const el = (e.target as Element | null)?.closest?.('.panel, .tile') as HTMLElement | null
      if (!el) return
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${e.clientX - r.left}px`)
      el.style.setProperty('--my', `${e.clientY - r.top}px`)
    })
  }, { passive: true })
}
