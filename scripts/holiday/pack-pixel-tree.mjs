// Packs the pixel-art Christmas tree for the site from the drawings in
// `_source/Christmas tree/`: the tree alone (the tall one), a sheet of things
// to hang on it (the wide one), and a sheet of the society's own ornaments
// (the square one: committee baubles, the logo, Dash, a doctor's things).
// Writes
//   src/assets/christmas/pixel-tree.webp     the tree
//   src/assets/christmas/pixel-sprites.webp  every ornament, in one picture
//   src/components/christmas/pixelTree.js    where each one is in it
//
//   node scripts/holiday/pack-pixel-tree.mjs
//
// A committee or division with no bauble of its own on the square sheet gets
// the wide sheet's blue bauble in its own colour (src/data/society.js), shade
// for shade.
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { committees } from '../../src/data/society.js'

const DIR = '_source/Christmas tree'
const LOGOS = '_source/media/logos/Divisions Logos-20260515T140643Z-3-001/Divisions Logos'
const files = await Promise.all(readdirSync(DIR).map((f) => loadImage(`${DIR}/${f}`)))
const treeImg = files.find((i) => i.height > i.width)
const sheetImg = files.find((i) => i.width > i.height)
const ownImg = files.find((i) => i.width === i.height)

const pixels = (img) => {
  const c = createCanvas(img.width, img.height)
  const g = c.getContext('2d')
  g.drawImage(img, 0, 0)
  return { c, g, data: g.getImageData(0, 0, img.width, img.height) }
}

// Every separate drawing on a picture: its box, found by filling outward from
// each solid cell of a coarse grid.
function islands(img, cell = 6) {
  const { data } = pixels(img)
  const gw = Math.ceil(img.width / cell)
  const gh = Math.ceil(img.height / cell)
  const solid = new Uint8Array(gw * gh)
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++)
      if (data.data[(y * img.width + x) * 4 + 3] > 40) solid[Math.floor(y / cell) * gw + Math.floor(x / cell)] = 1
  const seen = new Uint8Array(gw * gh)
  const out = []
  for (let i = 0; i < solid.length; i++) {
    if (!solid[i] || seen[i]) continue
    let x0 = gw, y0 = gh, x1 = 0, y1 = 0, n = 0
    const stack = [i]
    seen[i] = 1
    while (stack.length) {
      const k = stack.pop()
      const x = k % gw
      const y = (k / gw) | 0
      n++
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue
        const nk = ny * gw + nx
        if (solid[nk] && !seen[nk]) { seen[nk] = 1; stack.push(nk) }
      }
    }
    if (n > 12) out.push({ x: x0 * cell, y: y0 * cell, w: (x1 - x0 + 1) * cell, h: (y1 - y0 + 1) * cell })
  }
  return out
}

// The tree, trimmed to its own edges.
const [treeBox] = islands(treeImg).sort((a, b) => b.w * b.h - a.w * a.h)
const TREE_W = 1040
const treeScale = TREE_W / treeBox.w
const treeOut = createCanvas(TREE_W, Math.round(treeBox.h * treeScale))
treeOut.getContext('2d').drawImage(treeImg, treeBox.x, treeBox.y, treeBox.w, treeBox.h, 0, 0, treeOut.width, treeOut.height)

// The sheet: its tree is dropped, the rest read row by row.
const found = islands(sheetImg).sort((a, b) => b.w * b.h - a.w * a.h).slice(1)
const NAMES = [
  ['star', 'bow', 'bells', 'snowflake'],
  ['red', 'yellow', 'blue', 'sage'],
  ['cane', 'gingerbread', 'stocking', 'dash'],
  ['bulbYellow', 'bulbRed', 'bulbBlue', 'giftRed', 'giftGreen', 'giftBlue'],
]
const sprites = []
function read(img, list, names, k) {
  const rws = []
  list.sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2))
  for (const s of list) {
    const row = rws.find((q) => Math.abs(q.mid - (s.y + s.h / 2)) < 150)
    if (row) row.items.push(s)
    else rws.push({ mid: s.y + s.h / 2, items: [s] })
  }
  if (rws.length !== names.length) throw new Error(`expected ${names.length} rows, found ${rws.length}`)
  rws.forEach((row, r) => {
    row.items.sort((a, b) => a.x - b.x)
    if (row.items.length !== names[r].length) throw new Error(`row ${r + 1}: expected ${names[r].length} drawings, found ${row.items.length}`)
    row.items.forEach((box, i) => names[r][i] && sprites.push({ name: names[r][i], box, img, k }))
  })
}
read(sheetImg, found, NAMES, 1)
// The society's own sheet, four by four. Its baubles are drawn half as large
// again as the wide sheet's, so they are brought down to match. The jacket is
// left out.
read(
  ownImg,
  islands(ownImg),
  [
    [null, 'ausss', 'wings', 'dashPlush'],
    ['SCOPH', 'SCOME', 'SCORA', 'SCORP'],
    ['SCOPE', 'SCORE', 'RSD', 'PNSD'],
    ['stethoscope', 'coat', 'kit', 'badge'],
  ],
  0.68,
)

// One sprite in a new colour: every pixel of the glass keeps its lightness
// relative to the glass's own middle shade and takes the new hue.
const toHsl = (r, g, b) => {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) / 6 : max === g ? ((b - r) / d + 2) / 6 : ((r - g) / d + 4) / 6
  return [h, s, l]
}
const toRgb = (h, s, l) => {
  const f = (n) => {
    const k = (n + h * 12) % 12
    const a = s * Math.min(l, 1 - l)
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}
function recolour(box, hex) {
  const c = createCanvas(box.w, box.h)
  const g = c.getContext('2d')
  g.drawImage(sheetImg, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h)
  const img = g.getImageData(0, 0, box.w, box.h)
  const n = parseInt(hex.slice(1), 16)
  const [th, ts, tl] = toHsl(n >> 16, (n >> 8) & 255, n & 255)
  // A colour too dark to shade is lifted enough for its outline and shine to show.
  const mid = Math.max(0.16, Math.min(0.62, tl))
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] < 40) continue
    const [h, s, l] = toHsl(img.data[i], img.data[i + 1], img.data[i + 2])
    if (s < 0.22 || h < 0.5 || h > 0.68) continue // the cap, the outline, the white shine
    const [r, gg, b] = toRgb(th, Math.min(1, ts * (0.75 + s * 0.4)), Math.max(0.03, Math.min(0.95, l * (mid / 0.56))))
    img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b
  }
  g.putImageData(img, 0, 0)
  return c
}
const blue = sprites.find((s) => s.name === 'blue').box
for (const c of committees) {
  if (sprites.some((s) => s.name === c.abbr)) continue
  const canvas = recolour(blue, c.color)
  // Its own logo in white on the glass, as the drawn baubles carry theirs.
  const logo = await loadImage(`${LOGOS}/${c.abbr}/${c.abbr} White Logo Vertical.png`).catch(() => null)
  if (logo) {
    const g = canvas.getContext('2d')
    const fit = Math.min((blue.w * 0.6) / logo.width, (blue.h * 0.5) / logo.height)
    const w = logo.width * fit
    const h = logo.height * fit
    g.drawImage(logo, (blue.w - w) / 2, blue.h * 0.6 - h / 2, w, h)
  } else console.warn(`no logo found for ${c.abbr}: its bauble stays plain`)
  sprites.push({ name: c.abbr, box: { ...blue }, canvas, k: 1 })
}

// The atlas: sprites side by side in rows, at the tree's own scale.
const PAD = 4
const scaled = sprites.map((s) => ({ ...s, w: Math.round(s.box.w * treeScale * s.k), h: Math.round(s.box.h * treeScale * s.k) }))
const ATLAS_W = 1024
let x = 0, y = 0, rowH = 0
for (const s of scaled) {
  if (x + s.w > ATLAS_W) { x = 0; y += rowH + PAD; rowH = 0 }
  s.ax = x; s.ay = y
  x += s.w + PAD
  rowH = Math.max(rowH, s.h)
}
const atlas = createCanvas(ATLAS_W, y + rowH)
const ag = atlas.getContext('2d')
for (const s of scaled) ag.drawImage(s.canvas || s.img, ...(s.canvas ? [0, 0, s.box.w, s.box.h] : [s.box.x, s.box.y, s.box.w, s.box.h]), s.ax, s.ay, s.w, s.h)

mkdirSync('src/assets/christmas', { recursive: true })
writeFileSync('src/assets/christmas/pixel-tree.webp', treeOut.toBuffer('image/webp', 90))
writeFileSync('src/assets/christmas/pixel-sprites.webp', atlas.toBuffer('image/webp', 90))
const map = Object.fromEntries(scaled.map((s) => [s.name, [s.ax, s.ay, s.w, s.h]]))
writeFileSync(
  'src/components/christmas/pixelTree.js',
  `// Written by scripts/holiday/pack-pixel-tree.mjs from the drawings in
// \`_source/Christmas tree/\`. Do not edit by hand; run the script again.
import tree from '../../assets/christmas/pixel-tree.webp'
import sprites from '../../assets/christmas/pixel-sprites.webp'

export const PIXEL_TREE = {
  tree,
  width: ${treeOut.width},
  height: ${treeOut.height},
  sprites,
  atlas: [${atlas.width}, ${atlas.height}],
  // Each drawing in the atlas: x, y, width, height, in the tree's own pixels.
  at: ${JSON.stringify(map)},
}
`,
)
console.log(`tree ${treeOut.width}x${treeOut.height} (box ${JSON.stringify(treeBox)} of ${treeImg.width}x${treeImg.height}), atlas ${atlas.width}x${atlas.height}, ${scaled.length} sprites`)
