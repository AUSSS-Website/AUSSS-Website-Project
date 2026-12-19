import { describe, expect, it } from 'vitest'
import { snowGame, snowPose } from '../../lib/dashBrain.js'
import { arrive, bank, dig, land, mounds, settle, slump } from './drift.js'

function dice(seed = 1) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
const sum = (list) => list.reduce((a, b) => a + b, 0)

describe('the first fall', () => {
  it('brings a flake all the way down, gently, and then leaves it alone', () => {
    let owed = 900
    let was = Infinity
    let seconds = 0
    while (owed > 0 && seconds < 60) {
      const step = arrive(owed, 1 / 60, 70)
      expect(step).toBeLessThanOrEqual(70 / 60 + 1e-9)
      expect(step).toBeLessThanOrEqual(was + 1e-9)
      was = step
      owed -= step
      seconds += 1 / 60
    }
    expect(owed).toBe(0)
    expect(seconds).toBeGreaterThan(10)
    expect(seconds).toBeLessThan(25)
    expect(arrive(0, 1, 70)).toBe(0)
  })
})

describe('the snowbank', () => {
  it('has mounds within its height, with no cliffs', () => {
    const caps = mounds(720, 44, dice(4))
    expect(Math.max(...caps)).toBeLessThanOrEqual(44)
    expect(Math.min(...caps)).toBeGreaterThan(8)
    for (let x = 1; x < caps.length; x++) expect(Math.abs(caps[x] - caps[x - 1])).toBeLessThanOrEqual(2)
  })

  it('grows as flakes land and never past its mounds', () => {
    const roll = dice(7)
    const caps = mounds(200, 30, roll)
    const heights = bank(caps)
    const before = sum(heights)
    expect(land(heights, caps, 50, 5, roll)).toBe(true)
    expect(sum(heights)).toBeGreaterThan(before)
    for (let i = 0; i < 5000; i++) land(heights, caps, roll() * 200, 5, roll)
    heights.forEach((h, x) => expect(h).toBeLessThanOrEqual(caps[x]))
    expect(sum(heights)).toBeGreaterThan(sum(caps) * 0.9)
  })

  it('rolls down instead of standing up in a spike', () => {
    const caps = new Array(41).fill(50)
    const heights = new Array(41).fill(0)
    for (let i = 0; i < 100; i++) settle(heights, caps, 20, dice(i + 1))
    expect(sum(heights)).toBe(100)
    expect(Math.max(...heights)).toBeLessThan(15)
  })

  it('takes a flake that lands past either end', () => {
    const heights = [0, 0, 0]
    settle(heights, [5, 5, 5], -20)
    settle(heights, [5, 5, 5], 90)
    expect(sum(heights)).toBe(2)
  })
})

describe('playing in the snow', () => {
  it('cuts a round furrow, counts what came away and leaves the ground covered', () => {
    const heights = new Array(60).fill(20)
    const out = dig(heights, 30, 20, 6)
    expect(heights[30]).toBe(14)
    expect(heights[20]).toBe(20)
    expect(out).toBe(60 * 20 - sum(heights))
    dig(heights, 30, 2, 6)
    expect(heights[30]).toBe(2)
    expect(dig(heights, 30, 40, 6)).toBe(0)
  })

  it('slides in until it lies still, and loses none', () => {
    const heights = new Array(60).fill(20)
    dig(heights, 30, 8, 10)
    const before = sum(heights)
    let passes = 0
    while (slump(heights) && passes < 500) passes++
    expect(passes).toBeLessThan(500)
    expect(sum(heights)).toBe(before)
    for (let x = 1; x < heights.length; x++) expect(Math.abs(heights[x] - heights[x - 1])).toBeLessThanOrEqual(2)
  })
})

describe('Dash in the snow', () => {
  it('stays between the ends, joins one act to the next and finishes', () => {
    for (let seed = 1; seed < 60; seed++) {
      for (const [max, s] of [[275, 1], [1290, 1.5]]) {
        const game = snowGame({ x: seed * 20, min: 8, max, s, roll: dice(seed * 7919) })
        game.forEach((a, i) => {
          expect(Math.min(a.from, a.to)).toBeGreaterThanOrEqual(8)
          expect(Math.max(a.from, a.to)).toBeLessThanOrEqual(max)
          if (i) expect(a.from).toBe(game[i - 1].to)
          if (a.act === 'leap') expect(Math.abs(a.to - a.from)).toBeGreaterThan(40 * s)
        })
        const whole = game.reduce((t, a) => t + a.secs, 0)
        expect(snowPose(game, whole - 0.05).done).toBe(false)
        expect(snowPose(game, whole + 0.05).done).toBe(true)
        expect(whole).toBeLessThan(15)
      }
    }
  })

  it('has him the right way up at both ends of a roll', () => {
    const game = [{ act: 'roll', from: 0, to: 200, way: 1, secs: 2, rounds: 2 }]
    expect(snowPose(game, 0).turn % 360).toBe(0)
    expect(snowPose(game, 2).turn).toBe(720)
  })
})
