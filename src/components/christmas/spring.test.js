import { describe, expect, it } from 'vitest'
import { rubberBand, settled, stepSpring } from './spring.js'

function run(state, target, opts, seconds) {
  let s = state
  let peak = Math.abs(s.x - target)
  for (let t = 0; t < seconds; t += 1 / 60) {
    s = stepSpring(s, target, opts, 1 / 60)
    peak = Math.max(peak, Math.abs(s.x - target))
  }
  return { s, peak }
}

describe('stepSpring', () => {
  it('comes to rest on its target', () => {
    const { s } = run({ x: 60, v: 0 }, 0, { stiffness: 170, damping: 14 }, 3)
    expect(settled(s, 0)).toBe(true)
  })

  it('swings past the target and back when it is under-damped', () => {
    let s = { x: 60, v: 0 }
    let lowest = s.x
    for (let i = 0; i < 120; i++) {
      s = stepSpring(s, 0, { stiffness: 170, damping: 8 }, 1 / 60)
      lowest = Math.min(lowest, s.x)
    }
    expect(lowest).toBeLessThan(0)
  })

  it('never swings wider than where it was let go', () => {
    const { peak } = run({ x: 60, v: 0 }, 0, { stiffness: 170, damping: 8 }, 3)
    expect(peak).toBeLessThanOrEqual(60)
  })

  it('survives a frame that took seconds', () => {
    const s = stepSpring({ x: 60, v: 0 }, 0, { stiffness: 400, damping: 10 }, 5)
    expect(Number.isFinite(s.x)).toBe(true)
    expect(Math.abs(s.x)).toBeLessThanOrEqual(60)
  })

  it('does nothing in no time', () => {
    expect(stepSpring({ x: 5, v: 2 }, 0, {}, 0)).toEqual({ x: 5, v: 2 })
  })
})

describe('rubberBand', () => {
  it('gives nothing for no pull', () => {
    expect(rubberBand(0, 100)).toBe(0)
    expect(rubberBand(-20, 100)).toBe(0)
  })

  it('gives less the further it is pulled, and never passes its limit', () => {
    const a = rubberBand(50, 100)
    const b = rubberBand(100, 100)
    const c = rubberBand(100000, 100)
    expect(a).toBeGreaterThan(0)
    expect(b - a).toBeLessThan(a)
    expect(c).toBeLessThan(100)
  })
})
