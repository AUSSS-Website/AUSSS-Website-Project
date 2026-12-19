import { describe, expect, it } from 'vitest'
import { bulbAt, COLOURS, cord, FIRST_STEP, hang, isLit, pageColour, SHEET } from './lights.js'

describe('hang', () => {
  it('ties the string at both ends and hangs whole bulbs at any width', () => {
    for (const width of [160, 188, 410, 512, 720, 1280]) {
      const { y, bulbs } = hang(width)
      expect(y[0]).toBe(y[width])
      expect(y).toHaveLength(width + 1)
      expect(y.every(Number.isInteger)).toBe(true)
      expect(bulbs.length % 4).toBe(0)
      const half = SHEET.bulb.w / 2
      expect(bulbs[0].x).toBeGreaterThan(half)
      expect(bulbs.at(-1).x).toBeLessThan(width - half)
      for (let i = 1; i < bulbs.length; i++) expect(bulbs[i].x - bulbs[i - 1].x).toBeGreaterThan(SHEET.bulb.w)
    }
  })

  it('keeps bulbs off the stretch it is told to leave clear', () => {
    const { y, bulbs } = hang(720, { clear: 68 })
    expect(bulbs[0].x - SHEET.bulb.w / 2).toBeGreaterThan(68)
    expect(Math.max(...y.slice(0, 69))).toBeLessThanOrEqual(4)
  })

  it('draws a cord with no break in it', () => {
    const line = hang(200)
    for (let x = 1; x <= 200; x++) expect(Math.abs(line.y[x] - line.y[x - 1])).toBeLessThanOrEqual(2)
    expect(cord(line, 200).dark).not.toContain('NaN')
  })
})

describe('the show', () => {
  it('starts with every bulb on', () => {
    for (let i = 0; i < 32; i++) expect(isLit(i, FIRST_STEP)).toBe(true)
  })

  it('always has some bulbs lit, and lights each one', () => {
    const seen = new Set()
    for (let step = 0; step < 100; step++) {
      const lit = Array.from({ length: 8 }, (_, i) => i).filter((i) => isLit(i, step))
      expect(lit.length).toBeGreaterThan(0)
      lit.forEach((i) => seen.add(i))
    }
    expect(seen.size).toBe(8)
  })
})

it('knows a committee page by its colour', () => {
  expect(COLOURS[pageColour('/committees/scora')]).toBe('scora')
  expect(pageColour('/committees/rsd')).toBe(-1)
  expect(pageColour('/events')).toBe(-1)
})

it('finds the bulb under a point', () => {
  const { bulbs } = hang(400)
  expect(bulbAt(bulbs, bulbs[2].x, bulbs[2].y + 15)).toBe(2)
  expect(bulbAt(bulbs, (bulbs[2].x + bulbs[3].x) / 2, bulbs[2].y + 15)).toBe(-1)
  expect(bulbAt(bulbs, bulbs[2].x, bulbs[2].y + 60)).toBe(-1)
})
