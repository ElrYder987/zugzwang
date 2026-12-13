import { describe, expect, it } from 'vitest'
import { coachThreshold, LOUD, QUIET } from '../coach'

describe('coachThreshold', () => {
  it('laut am Anfang', () => { expect(coachThreshold([true, true, true])).toBe(LOUD) })
  it('leise bei 8 von 10 selbst erkannt', () => {
    expect(coachThreshold([false, false, true, true, true, true, true, true, true, true])).toBe(QUIET)
  })
  it('wieder laut, wenn es nachlässt', () => {
    expect(coachThreshold([true, true, true, true, true, true, true, false, false, false])).toBe(LOUD)
  })
})
