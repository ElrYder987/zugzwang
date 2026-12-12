import { describe, expect, it } from 'vitest'
import { levelOf, today } from '../progress'

describe('levelOf', () => {
  it('startet bei Level 1', () => expect(levelOf(0)).toEqual({ level: 1, into: 0, needed: 100 }))
  it('steigt mit XP', () => expect(levelOf(250).level).toBe(3))
})
