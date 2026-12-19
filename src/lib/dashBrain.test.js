import { describe, expect, it } from 'vitest'
import { DASH_SHEET } from './dashSheet.js'
import { DASH_CHRISTMAS } from '../components/christmas/dashChristmasSheet.js'
import { crispScale, dozesOff, eightWayLegs, feetOnScreen, movePose, moveFor, napSpot, pickRest, pickPrompt, pickWaypoint, placeBubble, rowFor, runRate, squeezeSpot, treeSpot } from './dashBrain.js'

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
  it('moves every leg on its own: no two walking poses alike, a foot down every other pose', () => {
    for (const row of ['walkDown', 'walkUp', 'walkDownRight', 'walkUpRight']) {
      expect(DASH_SHEET.footfalls[row].map((list) => list.length)).toEqual([1, 0, 1, 0, 1, 0, 1, 0])
    }
  })

  it('has every row the component plays', () => {
    for (const row of ['walkDown', 'walkUp', 'walkRight', 'walkDownRight', 'walkUpRight', 'idle', 'blink', 'sleep', 'sit', 'play', 'jump']) {
      expect(DASH_SHEET.rows).toContain(row)
    }
  })

  it('has the Christmas rows in the same places', () => {
    expect(DASH_CHRISTMAS.rows).toEqual(DASH_SHEET.rows.slice(0, DASH_CHRISTMAS.rows.length))
    expect(Object.keys(DASH_CHRISTMAS.footfalls)).toEqual(Object.keys(DASH_SHEET.footfalls))
  })
})

describe('rowFor', () => {
  it('walks the nearest of eight directions', () => {
    expect(rowFor(10, 2)).toEqual({ row: 'walkRight', flip: false })
    expect(rowFor(-10, 2)).toEqual({ row: 'walkRight', flip: true })
    expect(rowFor(2, 10)).toEqual({ row: 'walkDown', flip: false })
    expect(rowFor(2, -10)).toEqual({ row: 'walkUp', flip: false })
    expect(rowFor(10, 9)).toEqual({ row: 'walkDownRight', flip: false })
    expect(rowFor(-10, 9)).toEqual({ row: 'walkDownRight', flip: true })
    expect(rowFor(10, -9)).toEqual({ row: 'walkUpRight', flip: false })
    expect(rowFor(-10, -9)).toEqual({ row: 'walkUpRight', flip: true })
  })

  it('only plays rows that are on the sheet, with footfalls for each', () => {
    for (let a = 0; a < 360; a += 5) {
      const { row } = rowFor(Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180))
      expect(DASH_SHEET.rows).toContain(row)
      expect(DASH_SHEET.footfalls[row]).toHaveLength(DASH_SHEET.poses[row])
    }
  })
})

describe('his moves', () => {
  it('rests every way there is', () => {
    const roll = dice(3)
    const seen = new Set(Array.from({ length: 200 }, () => pickRest(roll)))
    expect([...seen].sort()).toEqual(['jump', 'play', 'sit', 'stand'])
  })

  it('plays only poses the sheet has, and always comes to an end', () => {
    for (const move of ['sit', 'play', 'jump']) {
      const stay = moveFor(move, dice(2))
      let t = 0
      for (; t < 30; t += 0.05) {
        const pose = movePose(move, t, stay)
        expect(pose.col).toBeLessThan(DASH_SHEET.poses[pose.row])
        if (pose.done) break
      }
      expect(t).toBeLessThan(12)
      expect(t).toBeGreaterThan(stay)
    }
  })

  it('gets down before it sits and up again after', () => {
    expect(movePose('sit', 0, 5)).toMatchObject({ row: 'sit', col: 0, round: false })
    expect(movePose('sit', 2, 5)).toMatchObject({ row: 'sit', round: true })
    expect(movePose('sit', 5.8, 5)).toMatchObject({ row: 'sit', col: 0, round: false, done: false })
    expect(movePose('sit', 6, 5).done).toBe(true)
  })

  it('leaves the ground in a jump and lands again', () => {
    expect(movePose('jump', 0.1, 0)).toMatchObject({ col: 0, rise: 0 })
    expect(movePose('jump', 0.43, 0).rise).toBeGreaterThan(0.9)
    expect(movePose('jump', 0.7, 0)).toMatchObject({ col: 3, air: 1, rise: 0 })
  })
})

describe('treeSpot', () => {
  it('lies on the skirt, right of the trunk, at any size of tree', () => {
    for (const tree of [{ left: 60, top: 100, width: 246, height: 380 }, { left: 200, top: -900, width: 480, height: 740 }]) {
      const spot = treeSpot(tree, size)
      expect(spot.x).toBeGreaterThan(tree.left)
      expect(spot.x + size.w * (45 / 92)).toBeGreaterThan(tree.left + tree.width * 0.55)
      expect(spot.x + size.w).toBeLessThan(tree.left + tree.width)
      expect(spot.y).toBeGreaterThan(tree.top + tree.height * 0.6)
      expect(spot.y + size.h * (54 / 74)).toBeLessThan(tree.top + tree.height)
    }
  })
})

describe('feetOnScreen', () => {
  it('places the feet with him and mirrors them with him', () => {
    expect(feetOnScreen([[10, 20]], { x: 100, y: 50 }, 2, false, 92)).toEqual([{ x: 120, y: 90 }])
    expect(feetOnScreen([[10, 20]], { x: 100, y: 50 }, 2, true, 92)).toEqual([{ x: 264, y: 90 }])
  })

  it('has every walking foot inside its cell', () => {
    for (const poses of Object.values(DASH_SHEET.footfalls)) {
      for (const list of poses) {
        for (const [x, y] of list) {
          expect(x).toBeGreaterThanOrEqual(0)
          expect(x).toBeLessThanOrEqual(DASH_SHEET.cellW)
          expect(y).toBeGreaterThanOrEqual(0)
          expect(y).toBeLessThanOrEqual(DASH_SHEET.cellH)
        }
      }
    }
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

  it('only goes along one of the eight ways he has poses for', () => {
    const roll = dice(21)
    for (let i = 0; i < 300; i++) {
      const from = { x: 8 + roll() * 1292, y: 90 + roll() * 710 }
      const to = pickWaypoint({ from, bounds, size, roll })
      const degrees = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI
      const off = Math.abs(degrees / 45 - Math.round(degrees / 45))
      expect(off).toBeLessThan(1e-6)
      // ...and so the row he plays is the way he moves.
      expect(rowFor(to.x - from.x, to.y - from.y)).toBeTruthy()
    }
  })

  it('walks in from beyond the edge of the screen', () => {
    const to = pickWaypoint({ from: { x: -138, y: 400 }, bounds, size, roll: dice(2) })
    expect(to.x).toBeGreaterThanOrEqual(bounds.minX)
    expect(to.x).toBeLessThanOrEqual(bounds.maxX)
  })

  it('copes with a screen smaller than he is', () => {
    const tight = { minX: 8, maxX: 4, minY: 90, maxY: 60 }
    const to = pickWaypoint({ from: { x: 8, y: 90 }, bounds: tight, size, roll: dice() })
    expect(to).toEqual({ x: 8, y: 90 })
  })
})

describe('eightWayLegs', () => {
  it('goes on the slant, then straight, and ends on the spot', () => {
    const legs = eightWayLegs({ x: 0, y: 0 }, { x: 300, y: -100 })
    expect(legs).toEqual([{ x: 100, y: -100 }, { x: 300, y: -100 }])
    let at = { x: 0, y: 0 }
    for (const leg of legs) {
      const degrees = (Math.atan2(leg.y - at.y, leg.x - at.x) * 180) / Math.PI
      expect(Math.abs(degrees / 45 - Math.round(degrees / 45))).toBeLessThan(1e-9)
      at = leg
    }
  })

  it('takes one leg when the spot is straight or on the slant', () => {
    expect(eightWayLegs({ x: 0, y: 0 }, { x: 0, y: 250 })).toEqual([{ x: 0, y: 250 }])
    expect(eightWayLegs({ x: 10, y: 10 }, { x: -90, y: 110 })).toEqual([{ x: -90, y: 110 }])
    expect(eightWayLegs({ x: 5, y: 5 }, { x: 5, y: 5 })).toEqual([{ x: 5, y: 5 }])
  })
})

describe('napSpot', () => {
  const bar = { left: 0, right: 400, top: 0, bottom: 96 }
  const box = (left, right) => ({ left, right, top: 20, bottom: 76 })
  const size = { w: 92, h: 74 }

  it('curls up just past the logo, in the middle of the bar', () => {
    const spot = napSpot({ bar, taken: [box(24, 136), box(300, 376)], from: 136, size })
    expect(spot).toEqual({ x: 148, y: 11 })
  })

  it('skips a gap too small for him', () => {
    const spot = napSpot({ bar, taken: [box(24, 136), box(200, 230)], from: 136, size })
    expect(spot.x).toBe(242)
  })

  it('ignores what hangs below the bar, and says when there is no room', () => {
    const below = { left: 140, right: 400, top: 96, bottom: 600 }
    expect(napSpot({ bar, taken: [box(24, 136), below], from: 136, size })).toEqual({ x: 148, y: 11 })
    expect(napSpot({ bar, taken: [box(24, 136), box(200, 400)], from: 136, size })).toBeNull()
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

describe('dozesOff', () => {
  it('sleeps once the page has been left alone for half a minute', () => {
    expect(dozesOff(0)).toBe(false)
    expect(dozesOff(29_999)).toBe(false)
    expect(dozesOff(30_000)).toBe(true)
  })
})

describe('runRate', () => {
  it('steps faster the faster the page scrolls, within limits', () => {
    expect(runRate(100, 1)).toBeLessThan(runRate(300, 1))
    expect(runRate(-300, 1)).toBe(runRate(300, 1))
    expect(runRate(5, 1)).toBe(6)
    expect(runRate(50000, 1)).toBe(16)
  })

  it('steps through a longer stride faster', () => {
    expect(runRate(300, 1, 8)).toBe(runRate(300, 1, 4) * 2)
  })

  it('takes his size into account', () => {
    expect(runRate(200, 2)).toBeLessThan(runRate(200, 1))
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

describe('squeezeSpot', () => {
  const bar = { left: 0, right: 375, top: 0, bottom: 96 }
  const size = { w: 92, h: 74 }

  it('leaves him at full size when the widest gap holds him', () => {
    // Back 16-56, logo 56-112, cart at 223: a gap of 111 from the logo.
    const taken = [
      { left: 16, right: 56, top: 28, bottom: 68 },
      { left: 223, right: 263, top: 28, bottom: 68 },
      { left: 271, right: 311, top: 28, bottom: 68 },
    ]
    const spot = squeezeSpot({ bar, taken, from: 112, size })
    expect(spot.k).toBe(1)
    expect(spot.x).toBeCloseTo(112 + 6 + (99 - 92) / 2)
  })

  it('makes him smaller only as much as the gap needs', () => {
    // The cart, the theme button and the menu fill the bar after the gap.
    const taken = [{ left: 182, right: 375, top: 28, bottom: 68 }]
    const spot = squeezeSpot({ bar, taken, from: 105, size })
    // 77 px of gap, 6 px clear each side: 65 px wide.
    expect(spot.k * size.w).toBeCloseTo(65)
    expect(spot.x).toBeCloseTo(111)
    expect(spot.y + (spot.k * size.h) / 2).toBeCloseTo(48)
  })

  it('gives up when he would be narrower than minW', () => {
    const taken = [{ left: 140, right: 180, top: 28, bottom: 68 }]
    expect(squeezeSpot({ bar, taken: [...taken, { left: 180, right: 375, top: 28, bottom: 68 }], from: 112, size })).toBeNull()
  })
})
