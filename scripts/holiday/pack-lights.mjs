// Packs the fairy lights from the user's drawing into one small sheet,
// src/assets/christmas/lights.png, at one pixel to a drawn pixel:
//   node scripts/holiday/pack-lights.mjs
//
// The drawing (_source/Christmas tree/lights.png, not in the repository) is
// pixel art on a clear ground, seven of its pixels to a drawn one. From it come
// the eight loose bulbs and the two corner pieces. The lit bulbs, the small
// bulbs and the glows are made here from the same colours, so every one of them
// sits on the same pixel grid.
//
// The sheet: a 36px column a colour, in the order of COLOURS in lights.js, and
// the corners under them. The places are SHEET in lights.js: keep them in step.
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'

const PITCH = 7
const img = await loadImage('_source/Christmas tree/lights.png')
const src = createCanvas(img.width, img.height)
src.getContext('2d').drawImage(img, 0, 0)
const data = src.getContext('2d').getImageData(0, 0, img.width, img.height).data

// One drawn pixel: the middle of its square, by the median, or null.
function px(x, y) {
  const v = [[], [], [], []]
  for (let a = 2; a < 5; a++)
    for (let b = 2; b < 5; b++)
      for (let k = 0; k < 4; k++) v[k].push(data[((y * PITCH + a) * img.width + x * PITCH + b) * 4 + k])
  const [r, g, b, alpha] = v.map((l) => l.sort((p, q) => p - q)[4])
  return alpha > 150 ? [r, g, b] : null
}
const cut = (x, y, w, h) => Array.from({ length: h }, (_, j) => Array.from({ length: w }, (_, i) => px(x + i, y + j)))

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16))
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
const WHITE = [255, 255, 255]
// The glow of each bulb, sampled from the drawing's lit ones. The black bulb is
// never lit there: here it glows violet, so it shows on the dark theme.
const GLOW = ['#ff8a2b', '#ff2a2e', '#9fd035', '#34c0fa', '#4f6bf0', '#3f62e0', '#9a5cf0', '#ffd257'].map(hex)
const BULB_X = [159, 182, 205, 228, 251, 274, 297, 320]

const CELL = 36
const sheet = createCanvas(CELL * 8, 208)
const ctx = sheet.getContext('2d')
const out = ctx.createImageData(sheet.width, sheet.height)
const put = (x, y, c, a = 255) => c && out.data.set([...c, a], (y * sheet.width + x) * 4)
const stamp = (cells, x, y) => cells.forEach((row, j) => row.forEach((c, i) => put(x + i, y + j, c)))

// The small bulb, in the corner pieces' size: g/G socket, o outline, b glass,
// s its shaded side, h the shine.
const SMALL = ['..GG..', '.GggG.', '.obbo.', 'ohbbso', 'ohbbso', 'obbbso', 'obbsso', '.obso.', '..oo..']

// A glow in four flat rings, the edges between them broken up by a chequer.
function glow(x0, y0, size, colour) {
  const mid = (size - 1) / 2
  const rings = [0.85, 0.62, 0.38, 0.17]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = (Math.hypot(x - mid, y - mid) / (mid + 0.5)) * 4 + ((x + y) % 2 ? 0.16 : -0.16)
      if (at < 4) put(x0 + x, y0 + y, colour, Math.round(255 * rings[Math.max(0, Math.floor(at))]))
    }
  }
}

BULB_X.forEach((bx, i) => {
  const bulb = cut(bx, 165, 13, 27)
  const GLASS = 10 // the first row of glass
  const edge = (x, y) => [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => !bulb[y + b]?.[x + a])
  const lit = bulb.map((row, y) =>
    row.map((c, x) => {
      if (!c || y < GLASS) return c
      // The white bulb only warms; the others take on their glow's colour.
      const white = i === 7
      if (edge(x, y)) return mix(c, GLOW[i], white ? 0.6 : 0.4)
      const shine = x < 6 && y < 17 && c[0] + c[1] + c[2] > bulb[16][7].reduce((a, b) => a + b) + 90
      return shine ? mix(c, WHITE, 0.6) : mix(c, GLOW[i], white ? 0.22 : 0.62)
    }),
  )
  stamp(bulb, i * CELL, 0)
  stamp(lit, i * CELL, 27)
  glow(i * CELL, 54, 35, GLOW[i])

  const from = { o: bulb[16][0], b: bulb[16][7], s: bulb[16][10], h: bulb[13][3], g: bulb[6][5], G: bulb[8][0] }
  const on = { ...from, o: lit[16][0], b: lit[16][7], s: lit[16][10], h: mix(lit[13][3], WHITE, 0.4) }
  for (const [y, tones] of [[0, from], [27, on]])
    stamp(SMALL.map((row) => [...row].map((k) => tones[k] || null)), i * CELL + 14, y)
  glow(i * CELL + 14, 89, 17, GLOW[i])
})
// The corners twice, for the light theme and the dark, their cord lightened to
// match the string's (.hol-cord in holiday.css), more so on the dark theme. The
// cord is the near-black that leans green; the bulbs' outlines lean another way.
const isCord = (c) => Math.max(...c) < 75 && c[1] > c[0] + 4 && c[1] >= c[2] - 20
;[cut(10, 154, 59, 51), cut(82, 154, 59, 51)].forEach((corner, i) => {
  const lighter = (t) => corner.map((row) => row.map((c) => (c && isCord(c) ? mix(c, [111, 191, 139], t) : c)))
  stamp(lighter(0.45), i * 60, 106)
  stamp(lighter(0.65), i * 60, 157)
})

ctx.putImageData(out, 0, 0)
const png = await sheet.encode('png')
writeFileSync('src/assets/christmas/lights.png', png)
console.log(`lights.png: ${sheet.width}x${sheet.height}, ${(png.length / 1024).toFixed(1)} KB`)
