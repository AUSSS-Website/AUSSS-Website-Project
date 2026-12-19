import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

function fakeStorage(initial = {}) {
  const m = new Map(Object.entries(initial))
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    dump: () => Object.fromEntries(m),
  }
}

let local
async function load(init = {}) {
  local = fakeStorage(init)
  vi.stubGlobal('window', { localStorage: local })
  vi.resetModules()
  const h = await import('./holiday.js')
  h.applyHolidaySetting({ on: true })
  return h
}

describe('the holiday theme', () => {
  beforeEach(() => vi.resetModules())
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.doUnmock('../components/christmas/flag.js')
  })

  it('is off with nothing saved', async () => {
    expect((await load()).holidayActive()).toBe(false)
  })

  it('stays on across visits once the ribbon is pulled, and off again after', async () => {
    const h = await load()
    h.setHolidayActive(true)
    expect(h.holidayActive()).toBe(true)
    expect(local.dump()).toEqual({ 'ausss-holiday': 'on' })
    const again = await load(local.dump())
    expect(again.holidayActive()).toBe(true)
    again.setHolidayActive(false)
    expect(again.holidayActive()).toBe(false)
    expect(local.dump()).toEqual({})
  })

  it('tells its listeners, and stops when they leave', async () => {
    const h = await load()
    const heard = vi.fn()
    const leave = h.onHolidayChange(heard)
    h.setHolidayActive(true)
    expect(heard).toHaveBeenCalledTimes(1)
    leave()
    h.setHolidayActive(false)
    expect(heard).toHaveBeenCalledTimes(1)
  })

  it('is off where storage is blocked, and still switches for the visit', async () => {
    vi.stubGlobal('window', {
      get localStorage() {
        throw new Error('blocked')
      },
    })
    vi.resetModules()
    const h = await import('./holiday.js')
    h.applyHolidaySetting({ on: true })
    expect(h.holidayActive()).toBe(false)
    h.setHolidayActive(true)
    expect(h.holidayActive()).toBe(true)
  })

  it('goes when the portal switches it off, and is remembered for next time', async () => {
    const h = await load({ 'ausss-holiday': 'on' })
    const heard = vi.fn()
    h.onHolidayChange(heard)
    expect(h.holidayOffered()).toBe(true)
    h.applyHolidaySetting({ on: false })
    expect(h.holidayOffered()).toBe(false)
    expect(h.holidayActive()).toBe(false)
    h.applyHolidaySetting({ on: true, until: '2000-01-01' })
    expect(heard).toHaveBeenCalledTimes(1)
    h.applyHolidaySetting({ on: true })
    expect(h.holidayActive()).toBe(true)
  })

  it('turns itself off when its last day has passed', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-07T20:00:00Z') }) // 22:00 in Cairo
    try {
      const h = await load({ 'ausss-holiday': 'on' })
      h.applyHolidaySetting({ on: true, until: '2027-01-07' })
      expect(h.holidayActive()).toBe(true)
      vi.setSystemTime(new Date('2027-01-07T22:30:00Z')) // past midnight there
      h.checkHolidayDates()
      expect(h.holidayActive()).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('is off for everyone while the feature is switched off, whatever was saved', async () => {
    vi.doMock('../components/christmas/flag.js', () => ({ CHRISTMAS_FEATURE_ENABLED: false }))
    expect((await load({ 'ausss-holiday': 'on' })).holidayActive()).toBe(false)
  })
})
