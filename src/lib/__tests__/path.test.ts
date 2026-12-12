import { describe, expect, it } from 'vitest'
import { LESSONS } from '../../lessons/content'
import { chapterUnlocked, nextStep, nodeDone, PATH } from '../path'
import { THEME_NAMES } from '../puzzles'

describe('Lernpfad', () => {
  it('verweist nur auf vorhandene Lektionen und Motive', () => {
    const ids = new Set<string>()
    for (const ch of PATH) {
      for (const n of ch.nodes) {
        expect(ids.has(n.id), n.id).toBe(false)
        ids.add(n.id)
        if (n.kind === 'lesson') expect(LESSONS.some((l) => l.id === n.lesson), n.lesson).toBe(true)
        if (n.kind === 'puzzles') expect(THEME_NAMES[n.theme], n.theme).toBeTruthy()
        if (n.kind === 'test') for (const t of [...n.themes, ...n.review]) expect(THEME_NAMES[t], t).toBeTruthy()
      }
      expect(ch.nodes[ch.nodes.length - 1].kind).toBe('test')
    }
  })
  it('führt Schritt für Schritt weiter', () => {
    const progress = { lessonsDone: [] as string[] }
    expect(nextStep({}, progress)?.node.id).toBe('l-blunder')
    progress.lessonsDone.push('blunder-check')
    expect(nextStep({}, progress)?.node.id).toBe('d-threat-1')
    expect(nodeDone(PATH[0].nodes[0], {}, progress)).toBe(true)
  })
  it('schaltet Kapitel durch bestandenen Test frei (auch als Einstufung)', () => {
    expect(chapterUnlocked(1, {})).toBe(false)
    const state = { 't-sicher': { at: '', passed: true } }
    expect(chapterUnlocked(1, state)).toBe(true)
    expect(nextStep(state, { lessonsDone: [] })?.chapter.id).toBe('taktik')
  })
})
