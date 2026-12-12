import { describe, expect, it } from 'vitest'
import { backupSummary, makeBackup, parseBackup } from '../backup'

describe('Datensicherung', () => {
  it('hin und zurück', () => {
    const b = makeBackup([], [], [{ key: 'eloGoal', value: '650' }], new Date('2026-12-12T20:00:00Z'))
    const back = parseBackup(JSON.stringify(b))
    expect(back.settings[0].value).toBe('650')
    expect(backupSummary(back)).toBe('0 Partien, 0 Fehlerkarten, Stand 12.12.2026')
  })
  it('lehnt fremde Dateien ab', () => {
    expect(() => parseBackup('hallo')).toThrow(/kein JSON/)
    expect(() => parseBackup('{"app":"x"}')).toThrow(/keine Zugzwang/)
    expect(() => parseBackup('{"app":"zugzwang","format":2}')).toThrow(/neueren/)
    expect(() => parseBackup('{"app":"zugzwang","format":1,"games":[]}')).toThrow(/unvollständig/)
  })
})
