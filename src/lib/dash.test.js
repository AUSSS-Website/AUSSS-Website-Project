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
let session
async function load(localInit = {}, sessionInit = {}) {
  local = fakeStorage(localInit)
  session = fakeStorage(sessionInit)
  vi.stubGlobal('window', { localStorage: local, sessionStorage: session })
  vi.resetModules()
  return import('./dash.js')
}

describe('where Dash starts', () => {
  beforeEach(() => vi.resetModules())
  afterEach(() => vi.unstubAllGlobals())

  it('starts asleep with nothing saved', async () => {
    expect((await load()).dashMode()).toBe('nap')
  })

  it('starts asleep even where an older version kept him awake, and forgets that', async () => {
    const dash = await load({ 'ausss-dash': 'on' })
    expect(dash.dashMode()).toBe('nap')
    expect(local.dump()).toEqual({})
  })

  it('stays awake in the same tab after a tap, but only there', async () => {
    const dash = await load()
    dash.setDashNapping(false)
    expect(dash.dashMode()).toBe('on')
    expect(session.dump()).toEqual({ 'ausss-dash': 'on' })
    expect(local.dump()).toEqual({})
    // The same tab, a new page load.
    expect((await load({}, session.dump())).dashMode()).toBe('on')
  })

  it('goes back to bed with the cross', async () => {
    const dash = await load({}, { 'ausss-dash': 'on' })
    dash.setDashNapping(true)
    expect(dash.dashMode()).toBe('nap')
    expect(session.dump()).toEqual({})
  })

  it('keeps him hidden across visits, and brings him back asleep', async () => {
    const dash = await load()
    dash.setDashHidden(true)
    expect(local.dump()).toEqual({ 'ausss-dash': 'off' })
    const again = await load(local.dump())
    expect(again.dashMode()).toBe('off')
    again.setDashHidden(false)
    expect(again.dashMode()).toBe('nap')
    expect(local.dump()).toEqual({})
  })

  it('starts asleep where storage is blocked', async () => {
    vi.stubGlobal('window', {
      get localStorage() {
        throw new Error('blocked')
      },
      get sessionStorage() {
        throw new Error('blocked')
      },
    })
    vi.resetModules()
    expect((await import('./dash.js')).dashMode()).toBe('nap')
  })
})
