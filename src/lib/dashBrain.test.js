import { describe, expect, it } from 'vitest'
import { DASH_SHEET } from './dashSheet.js'
import { crispScale, napsNext, pawAt, pickPrompt, pickWaypoint, placeBubble, rowFor } from './dashBrain.js'

// A dice that gives the same numbers every time.
function dice(seed = 1) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const bounds = { minX: 8, maxX: 1300, minY: 90, maxY: 800 }
const size = { w: 138, h: 111 }

describe('the sheet', () => {
  it('has every row the component plays', () => {
    for (const row of ['walkDown', 'walkUp', 'walkRight', 'idle', 'sleep']) {
      expect(DASH_SHEET.rows).toContain(row)
    }
  })
})

describe('rowFor', () => {
  it('walks the way he is going most', () => {
    expect(rowFor(10, 2)).toEqual({ row: 'walkRight', flip: false })
    expect(rowFor(-10, 2)).toEqual({ row: 'walkRight', flip: true })
    expect(rowFor(2, 10)).toEqual({ row: 'walkDown', flip: false })
    expect(rowFor(2, -10)).toEqual({ row: 'walkUp', flip: false })
  })
})

describe('pickWaypoint', () => {
  it('stays inside the bounds and goes a fair way', () => {
    const roll = dice(5)
    for (let i = 0; i < 200; i++) {
      const from = { x: 8 + roll() * 1292, y: 90 + roll() * 710 }
      const to = pickWaypoint({ from, bounds, size, roll })
      expect(to.x).toBeGreaterThanOrEqual(bounds.minX)
      expect(to.x).toBeLessThanOrEqual(bounds.maxX)
      expect(to.y).toBeGreaterThanOrEqual(bounds.minY)
      expect(to.y).toBeLessThanOrEqual(bounds.maxY)
      expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeGreaterThanOrEqual(size.w * 1.5)
    }
  })

  it('keeps off what can be clicked when it can', () => {
    // A band of buttons across the left half of the screen.
    const blocked = (to) => (to.x < 650 ? 1 : 0)
    const roll = dice(9)
    for (let i = 0; i < 100; i++) {
      const to = pickWaypoint({ from: { x: 1200, y: 400 }, bounds, size, blocked, roll })
      expect(to.x).toBeGreaterThanOrEqual(650)
    }
  })

  it('takes the least blocked spot when nowhere is clear', () => {
    const blocked = (to) => 1 + Math.floor(to.y / 100)
    const to = pickWaypoint({ from: { x: 600, y: 800 }, bounds, size, blocked, roll: dice(3) })
    expect(to.y).toBeLessThan(300)
  })

  it('copes with a screen smaller than he is', () => {
    const tight = { minX: 8, maxX: 4, minY: 90, maxY: 60 }
    const to = pickWaypoint({ from: { x: 8, y: 90 }, bounds: tight, size, roll: dice() })
    expect(to).toEqual({ x: 8, y: 90 })
  })
})

describe('pickPrompt', () => {
  it('never says the same line twice running', () => {
    const lines = ['a', 'b', 'c']
    const roll = dice(4)
    let last = ''
    for (let i = 0; i < 200; i++) {
      const next = pickPrompt(lines, last, roll)
      expect(next).not.toBe(last)
      last = next
    }
  })

  it('repeats a list of one', () => {
    expect(pickPrompt(['only'], 'only')).toBe('only')
    expect(pickPrompt([], 'x')).toBe('')
  })
})

describe('placeBubble', () => {
  const view = { w: 375, h: 740 }
  const bubble = { w: 200, h: 60 }

  it('sits above him and points at him', () => {
    const at = placeBubble({ x: 100, y: 400, w: 90, h: 70 }, bubble, view)
    expect(at.below).toBe(false)
    expect(at.y + bubble.h).toBeLessThanOrEqual(400)
    expect(at.x + at.tailX).toBeCloseTo(145)
  })

  it('goes below him near the top', () => {
    const at = placeBubble({ x: 100, y: 70, w: 90, h: 70 }, bubble, view, { top: 56 })
    expect(at.below).toBe(true)
    expect(at.y).toBeGreaterThanOrEqual(140)
  })

  it('stays on the screen at either edge', () => {
    for (const x of [0, 300]) {
      const at = placeBubble({ x, y: 400, w: 90, h: 70 }, bubble, view)
      expect(at.x).toBeGreaterThanOrEqual(8)
      expect(at.x + bubble.w).toBeLessThanOrEqual(view.w - 8)
      expect(at.tailX).toBeGreaterThanOrEqual(14)
      expect(at.tailX).toBeLessThanOrEqual(bubble.w - 14)
    }
  })
})

describe('napsNext', () => {
  it('naps now and then, not every time', () => {
    const roll = dice(8)
    let naps = 0
    for (let i = 0; i < 1000; i++) if (napsNext(roll)) naps++
    expect(naps).toBeGreaterThan(120)
    expect(naps).toBeLessThan(320)
  })
})

describe('pawAt', () => {
  it('puts prints either side of his path, pointing his way', () => {
    const right = { x: 1, y: 0 }
    const p = pawAt({ x: 0, y: 0 }, right, 1, 5)
    expect(p.x).toBeCloseTo(0)
    expect(p).toMatchObject({ y: 5, deg: 90 })
    expect(pawAt({ x: 0, y: 0 }, right, -1, 5)).toMatchObject({ y: -5 })
    expect(pawAt({ x: 0, y: 0 }, { x: 0, y: -1 }, 1, 5).deg).toBeCloseTo(0)
  })
})

describe('crispScale', () => {
  it('lands on whole screen pixels', () => {
    expect(crispScale(1.5, 2)).toBe(1.5)
    expect(crispScale(1.5, 1)).toBe(2)
    expect(crispScale(1.5, 3)).toBeCloseTo(1.6667, 3)
    expect(crispScale(0.2, 1)).toBe(1)
  })
})
