import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isChunkLoadError, reloadForNewDeploy } from './chunkReload.js'

describe('isChunkLoadError', () => {
  it('knows the browsers’ messages for a chunk that could not be fetched', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/A-1.js'))).toBe(true)
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true)
    expect(isChunkLoadError(new Error('Unable to preload CSS for /assets/A-1.css'))).toBe(true)
  })

  it('leaves other errors alone', () => {
    expect(isChunkLoadError(new TypeError('x is undefined'))).toBe(false)
    expect(isChunkLoadError(null)).toBe(false)
  })
})

describe('reloadForNewDeploy', () => {
  let reload
  let store

  beforeEach(() => {
    reload = vi.fn()
    store = new Map()
    vi.stubGlobal('window', {
      location: { reload },
      sessionStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
      },
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('reloads once, then not again within ten seconds', () => {
    expect(reloadForNewDeploy(1_000_000)).toBe(true)
    expect(reloadForNewDeploy(1_005_000)).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('reloads again after the window has passed', () => {
    reloadForNewDeploy(1_000_000)
    expect(reloadForNewDeploy(1_011_000)).toBe(true)
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('does not reload when storage is unavailable', () => {
    vi.stubGlobal('window', {
      location: { reload },
      get sessionStorage() {
        throw new Error('blocked')
      },
    })
    expect(reloadForNewDeploy(1_000_000)).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })
})
