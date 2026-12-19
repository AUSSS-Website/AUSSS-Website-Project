import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// A PNG can be a small file and still be tens of millions of pixels, all of
// which the browser unpacks to show it: that makes scrolling stutter.
// scripts/shrink-logos.mjs brings a logo down to size.
const MOST = 2_000_000

const pngs = readdirSync('public', { recursive: true })
  .map(String)
  .filter((f) => f.endsWith('.png'))

describe('pictures in public/', () => {
  it('finds them', () => expect(pngs.length).toBeGreaterThan(10))
  it.each(pngs)('%s is not larger than the site can use', (f) => {
    const head = readFileSync(join('public', f)).subarray(0, 24)
    expect(head.readUInt32BE(16) * head.readUInt32BE(20)).toBeLessThanOrEqual(MOST)
  })
})
