import { describe, expect, it } from 'vitest'
import { bank, land, mounds, settle } from './drift.js'

function dice(seed = 1) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
const sum = (list) => list.reduce((a, b) => a + b, 0)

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
