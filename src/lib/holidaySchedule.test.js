import { describe, expect, it } from 'vitest'
import { holidayDatesProblem, holidayPhase, readHoliday } from './holidaySchedule.js'

describe('the holiday mode setting', () => {
  it('is off when it is missing, switched off or not a setting at all', () => {
    for (const v of [undefined, null, 'on', [], {}, { on: 'true' }, { on: false, from: '2026-12-01' }]) {
      expect(holidayPhase(v, '2026-12-20')).toBe('off')
    }
  })

  it('stays on without dates', () => {
    expect(holidayPhase({ on: true, from: null, until: null }, '2026-07-01')).toBe('on')
  })

  it('runs from its first day to its last, both included', () => {
    const v = { on: true, from: '2026-12-10', until: '2027-01-07' }
    expect(holidayPhase(v, '2026-12-09')).toBe('waiting')
    expect(holidayPhase(v, '2026-12-10')).toBe('on')
    expect(holidayPhase(v, '2027-01-07')).toBe('on')
    expect(holidayPhase(v, '2027-01-08')).toBe('over')
  })

  it('takes either date alone, and drops what is not a date', () => {
    expect(holidayPhase({ on: true, until: '2026-12-25' }, '2026-12-26')).toBe('over')
    expect(holidayPhase({ on: true, from: '2026-12-25' }, '2026-12-24')).toBe('waiting')
    expect(readHoliday({ on: true, from: 'soon', until: 5 })).toEqual({ on: true, from: null, until: null })
  })
})

describe('the dates typed in the portal', () => {
  it('must be in order and not over already', () => {
    expect(holidayDatesProblem('2026-12-20', '2026-12-10', '2026-12-01')).toMatch(/before the first/)
    expect(holidayDatesProblem('', '2026-12-10', '2026-12-11')).toMatch(/already passed/)
    expect(holidayDatesProblem('2026-12-10', '2026-12-10', '2026-12-10')).toBe('')
    expect(holidayDatesProblem('', '', '2026-12-10')).toBe('')
  })
})
