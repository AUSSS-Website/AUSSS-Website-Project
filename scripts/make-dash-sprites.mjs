// Builds Dash's sprite sheet for the site from the drawn sheet. Run once after
// the drawing changes:
//   node scripts/make-dash-sprites.mjs
//
// The drawing (_source/Dash/, not in the repository) is one 2048px picture of
// Dash seen from above, on a grey chequered ground: six rows of four poses,
// each row named in letters on the left. It is pixel art blown up: every drawn
// pixel is a 5.12px square (a 400 by 400 grid), softened by the JPEG. This
// reads it back to one pixel per square, so the site can show it sharp at any
// whole size:
//
//   1. the ground is everything pale and grey that can be reached from the
//      picture's edge, so the whites of his eyes and belly, inside a dark
//      outline, stay;
//   2. each big island left over is one pose; a small island close to one (the
//      "zzz" of a nap, the flick of his tail) belongs to it; the letters are
//      of a size between the two and are dropped;
//   3. each square takes the middle colour of the pixels round its centre;
//   4. a pose is set in its cell by its centre of weight, so the body holds
//      still while legs and tail move.
//
// WALK LEFT is not used: it is a different drawing from WALK RIGHT (no
// badges), so the site mirrors WALK RIGHT instead. The first IDLE pose is
// kept but has lost the tip of its tail under the row's name; the component
// plays the other three.
//
// Output: public/assets/mascot/dash-sprites.png, and src/lib/dashSheet.js with
// the sheet's measures for the component (src/components/Dash.jsx).
import fs from 'node:fs/promises'
import path from 'node:path'
import { createCanvas, loadImage } from '@napi-rs/canvas'

const root = process.cwd()
const SRC = path.join(root, '_source/Dash/Gemini_Generated_Image_d3jnxwd3jnxwd3jn.jpg')
const OUT_IMG = path.join(root, 'public/assets/mascot/dash-sprites.png')
const OUT_JS = path.join(root, 'src/lib/dashSheet.js')

const DRAWN = ['walkDown', 'walkUp', 'walkRight', 'walkLeft', 'idle', 'sleep']
const KEPT = ['walkDown', 'walkUp', 'walkRight', 'idle', 'sleep']
const COLS = 4
const GRID = 400 // drawn pixels across the picture
const MIN_POSE = 15000 // a pose covers ~45,000 pixels; a letter about 1,500
const MAX_EXTRA = 600 // a "z" or a tail flick covers about 200
const EXTRA_REACH = 70 // how far from a pose one of those may sit
const PAD = 1 // clear squares round a pose
// The "zzz" and the tail flicks are drawn in black, which is lost on the dark
// theme: they take a mid green that reads on both.
const EXTRA_COLOUR = [96, 150, 112]

const img = await loadImage(SRC)
const W = img.width
const H = img.height
const P = W / GRID
const full = createCanvas(W, H)
const fctx = full.getContext('2d')
fctx.drawImage(img, 0, 0)
const data = fctx.getImageData(0, 0, W, H).data

// 1. The ground.
const pale = (i) => {
  const r = data[i * 4]
  const g = data[i * 4 + 1]
  const b = data[i * 4 + 2]
  return Math.min(r, g, b) > 196 && Math.max(r, g, b) - Math.min(r, g, b) < 14
}
const ground = new Uint8Array(W * H)
{
  const stack = []
  for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x)
  for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1)
  while (stack.length) {
    const i = stack.pop()
    if (ground[i] || !pale(i)) continue
    ground[i] = 1
    const x = i % W
    if (x > 0) stack.push(i - 1)
    if (x < W - 1) stack.push(i + 1)
    if (i >= W) stack.push(i - W)
    if (i < W * (H - 1)) stack.push(i + W)
  }
}

// 2. The islands.
const label = new Int32Array(W * H)
const islands = []
for (let start = 0; start < W * H; start++) {
  if (ground[start] || label[start]) continue
  const id = islands.length + 1
  const p = { id, n: 0, x0: W, x1: 0, y0: H, y1: 0, sumX: 0, sumY: 0 }
  const stack = [start]
  label[start] = id
  while (stack.length) {
    const i = stack.pop()
    const x = i % W
    const y = (i / W) | 0
    p.n++
    p.sumX += x
    p.sumY += y
    if (x < p.x0) p.x0 = x
    if (x > p.x1) p.x1 = x
    if (y < p.y0) p.y0 = y
    if (y > p.y1) p.y1 = y
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue
        const j = ny * W + nx
        if (!ground[j] && !label[j]) {
          label[j] = id
          stack.push(j)
        }
      }
    }
  }
  islands.push(p)
}
const poses = islands.filter((p) => p.n >= MIN_POSE)
if (poses.length !== DRAWN.length * COLS) {
  throw new Error(`Expected ${DRAWN.length * COLS} poses in the drawing, found ${poses.length}.`)
}

// A small island joins the pose it sits beside. `owner` maps every island's
// id to the pose it is part of (0: none).
const owner = new Int32Array(islands.length + 1)
for (const p of poses) {
  owner[p.id] = p.id
  p.cx = p.sumX / p.n
  p.cy = p.sumY / p.n
}
for (const e of islands) {
  if (e.n < 40 || e.n > MAX_EXTRA) continue
  const gap = (p) =>
    Math.max(0, p.x0 - e.x1, e.x0 - p.x1) + Math.max(0, p.y0 - e.y1, e.y0 - p.y1)
  const near = poses.reduce((a, b) => (gap(a) <= gap(b) ? a : b))
  if (gap(near) > EXTRA_REACH) continue
  owner[e.id] = near.id
  near.x0 = Math.min(near.x0, e.x0)
  near.x1 = Math.max(near.x1, e.x1)
  near.y0 = Math.min(near.y0, e.y0)
  near.y1 = Math.max(near.y1, e.y1)
}

// Rows from the top of the picture down, four to a row, then left to right.
poses.sort((a, b) => a.cy - b.cy)
const rows = {}
for (const [r, name] of DRAWN.entries()) {
  rows[name] = poses.slice(r * COLS, r * COLS + COLS).sort((a, b) => a.cx - b.cx)
}

// 3. One square of the grid: is it part of this pose, and what colour.
const SPOTS = [-1.2, 0, 1.2]
function square(gx, gy, id) {
  const cx = (gx + 0.5) * P
  const cy = (gy + 0.5) * P
  let inside = 0
  let extra = 0
  const rs = []
  const gs = []
  const bs = []
  for (const dy of SPOTS) {
    for (const dx of SPOTS) {
      const x = Math.round(cx + dx)
      const y = Math.round(cy + dy)
      if (x < 0 || x >= W || y < 0 || y >= H) continue
      const i = y * W + x
      if (owner[label[i]] === id) {
        inside++
        if (label[i] !== id) extra++
      }
      rs.push(data[i * 4])
      gs.push(data[i * 4 + 1])
      bs.push(data[i * 4 + 2])
    }
  }
  if (inside < 5) return null
  if (extra * 2 > inside) return EXTRA_COLOUR
  const mid = (list) => list.sort((a, b) => a - b)[list.length >> 1]
  return [mid(rs), mid(gs), mid(bs)]
}

// 4. One cell size for every kept pose, wide and tall enough either side of
// the centre of weight.
const kept = KEPT.flatMap((name) => rows[name])
let halfW = 0
let halfH = 0
for (const p of kept) {
  p.gx0 = Math.floor(p.x0 / P)
  p.gx1 = Math.floor(p.x1 / P)
  p.gy0 = Math.floor(p.y0 / P)
  p.gy1 = Math.floor(p.y1 / P)
  p.gcx = Math.round(p.cx / P)
  p.gcy = Math.round(p.cy / P)
  halfW = Math.max(halfW, p.gcx - p.gx0, p.gx1 - p.gcx + 1)
  halfH = Math.max(halfH, p.gcy - p.gy0, p.gy1 - p.gcy + 1)
}
const cellW = (halfW + PAD) * 2
const cellH = (halfH + PAD) * 2

const sheet = createCanvas(cellW * COLS, cellH * KEPT.length)
const sctx = sheet.getContext('2d')
const out = sctx.createImageData(sheet.width, sheet.height)
for (const [r, name] of KEPT.entries()) {
  for (const [c, p] of rows[name].entries()) {
    const offX = c * cellW + cellW / 2 - p.gcx
    const offY = r * cellH + cellH / 2 - p.gcy
    for (let gy = p.gy0; gy <= p.gy1; gy++) {
      for (let gx = p.gx0; gx <= p.gx1; gx++) {
        const colour = square(gx, gy, p.id)
        if (!colour) continue
        const o = ((gy + offY) * sheet.width + gx + offX) * 4
        out.data[o] = colour[0]
        out.data[o + 1] = colour[1]
        out.data[o + 2] = colour[2]
        out.data[o + 3] = 255
      }
    }
  }
}

// 5. The walk. The drawing's four walking poses hardly differ, so on their
// own he seems to glide. Here each pose's legs are found and moved: from
// above, the legs are the bumps on his sides, and they step along his body
// in diagonal pairs (front left with back right); from the side, they are
// the bumps under his belly, and they swing forward and back in turn, the
// one coming forward lifted a pixel. A leg goes behind the body where the
// two meet.
const STEP = 2 // drawn pixels a leg moves either way
const GAIT = [STEP, 0, -STEP, 0] // the first pair; the second does the opposite
const SIDE_GAIT = [3, 0, -3, 0] // from the side, at the foot
const SIDE_HIP = 6 // rows above the belly line the swing starts from
const at = (x, y) => (y * sheet.width + x) * 4

// Narrow bumps along a profile (one number a scan line, -Infinity where the
// line is empty): the profile minus its morphological opening. Returns, per
// scan line, the baseline the body would have without the bump, or null.
function bumps(profile, window) {
  const n = profile.length
  const filter = (list, pick) =>
    list.map((_, i) => {
      let v = list[i]
      for (let j = Math.max(0, i - window); j <= Math.min(n - 1, i + window); j++) v = pick(v, list[j])
      return v
    })
  const base = filter(filter(profile, Math.min), Math.max)
  const first = profile.findIndex((v) => v > -Infinity)
  const last = n - 1 - [...profile].reverse().findIndex((v) => v > -Infinity)
  const out = profile.map((v, i) => (v > base[i] + 1 ? base[i] : null))
  // Bumps that run into either end of him are his snout or tail, not legs.
  const segments = []
  for (let i = 0; i < n; i++) {
    if (out[i] === null) continue
    const start = i
    while (i + 1 < n && out[i + 1] !== null) i++
    if (start <= first + 1 || i >= last - 1) for (let j = start; j <= i; j++) out[j] = null
    else segments.push([start, i])
  }
  return { base: out, segments }
}

function walkCell(row, col, mode, headSign) {
  const x0 = col * cellW
  const y0 = row * cellH
  const solid = (x, y) => out.data[at(x0 + x, y0 + y) + 3] > 0
  const legs = [] // { pixels: [[x, y, rgba]], pair: 0 | 1 }
  const centre = { x: 0, y: 0, n: 0 }
  for (let y = 0; y < cellH; y++) {
    for (let x = 0; x < cellW; x++) {
      if (!solid(x, y)) continue
      centre.x += x
      centre.y += y
      centre.n++
    }
  }
  centre.x /= centre.n
  centre.y /= centre.n

  const take = (inLeg, pair) => {
    const pixels = []
    for (let y = 0; y < cellH; y++) {
      for (let x = 0; x < cellW; x++) {
        if (!solid(x, y) || !inLeg(x, y)) continue
        const o = at(x0 + x, y0 + y)
        pixels.push([x, y, out.data.slice(o, o + 4)])
      }
    }
    if (pixels.length) legs.push({ pixels, pair })
  }

  if (mode === 'top') {
    for (const side of [-1, 1]) {
      // How far out his edge is on this side, a row at a time.
      const profile = []
      for (let y = 0; y < cellH; y++) {
        let edge = -Infinity
        for (let x = 0; x < cellW; x++) if (solid(x, y)) edge = Math.max(edge, side * x)
        profile.push(edge)
      }
      const { base, segments } = bumps(profile, 7)
      for (const [from, to] of segments) {
        const front = ((from + to) / 2 - centre.y) * headSign > 0
        const pair = (side < 0) === front ? 0 : 1
        take((x, y) => y >= from && y <= to && base[y] !== null && side * x > base[y], pair)
      }
    }
  } else {
    const profile = []
    for (let x = 0; x < cellW; x++) {
      let edge = -Infinity
      for (let y = 0; y < cellH; y++) if (solid(x, y)) edge = y
      profile.push(edge)
    }
    const { base, segments } = bumps(profile, 12)
    // From the side only the feet stand out below the belly, and a foot moved
    // on its own would come off. So the whole leg swings: from a few rows
    // above the belly line down to the foot, each row is moved further the
    // lower it is, nothing at the hip and the full step at the foot.
    const swing = segments.map(([from, to], i) => {
      let belly = Infinity
      let foot = 0
      for (let x = from; x <= to; x++) {
        belly = Math.min(belly, base[x])
        foot = Math.max(foot, profile[x])
      }
      const hip = Math.max(0, belly - SIDE_HIP)
      const x1 = Math.max(0, from - 2)
      const x2 = Math.min(cellW - 1, to + 2)
      const rows = []
      for (let y = hip; y <= foot; y++) {
        const row = []
        for (let x = x1; x <= x2; x++) row.push(out.data.slice(at(x0 + x, y0 + y), at(x0 + x, y0 + y) + 4))
        rows.push(row)
      }
      return { x1, x2, hip, belly, foot, rows, pair: i % 2 }
    })
    for (const leg of swing) {
      const shift = (leg.pair === 0 ? SIDE_GAIT[col] : -SIDE_GAIT[col]) * headSign
      const lifted = (leg.pair === 0 && col === 3) || (leg.pair === 1 && col === 1)
      // Below the belly the old leg is cleared; above it the body stays, and
      // the sheared rows are drawn over it, so no gap opens.
      for (let y = leg.belly + 1; y <= leg.foot; y++) {
        for (let x = leg.x1; x <= leg.x2; x++) out.data.fill(0, at(x0 + x, y0 + y), at(x0 + x, y0 + y) + 4)
      }
      leg.rows.forEach((row, k) => {
        const y = leg.hip + k
        const t = (y - leg.hip) / Math.max(1, leg.foot - leg.hip)
        const dx = Math.round(shift * t)
        const ny = y - (lifted && y > leg.belly ? 1 : 0)
        row.forEach((rgba, j) => {
          if (rgba[3] === 0) return
          const nx = leg.x1 + j + dx
          if (nx < 0 || nx >= cellW || ny < 0) return
          out.data.set(rgba, at(x0 + nx, y0 + ny))
        })
      })
    }
    return swing.length
  }

  // Lift the legs out, then put each back where this pose has it.
  for (const leg of legs) for (const [x, y] of leg.pixels) out.data.fill(0, at(x0 + x, y0 + y), at(x0 + x, y0 + y) + 4)
  for (const leg of legs) {
    const shift = (leg.pair === 0 ? GAIT[col] : -GAIT[col]) * headSign
    for (const [x, y, rgba] of leg.pixels) {
      const nx = x
      const ny = y + shift
      if (nx < 0 || ny < 0 || nx >= cellW || ny >= cellH) continue
      const o = at(x0 + nx, y0 + ny)
      if (out.data[o + 3] > 0) continue // behind the body
      out.data.set(rgba, o)
    }
  }
  return legs.length
}

const legCount = {}
for (const [name, mode, headSign] of [
  ['walkDown', 'top', 1],
  ['walkUp', 'top', -1],
  ['walkRight', 'side', 1],
]) {
  const row = KEPT.indexOf(name)
  legCount[name] = [0, 1, 2, 3].map((col) => walkCell(row, col, mode, headSign))
}
sctx.putImageData(out, 0, 0)

await fs.mkdir(path.dirname(OUT_IMG), { recursive: true })
const png = await sheet.encode('png')
await fs.writeFile(OUT_IMG, png)

await fs.writeFile(
  OUT_JS,
  `// Written by scripts/make-dash-sprites.mjs: the measures of Dash's sprite sheet,
// in the drawing's own pixels. Do not edit by hand; run the script again after
// the drawing changes.
export const DASH_SHEET = {
  src: '/assets/mascot/dash-sprites.png',
  cols: ${COLS},
  rows: ${JSON.stringify(KEPT)},
  cellW: ${cellW},
  cellH: ${cellH},
}
`,
)

console.log(`${path.relative(root, OUT_IMG)}: ${sheet.width}x${sheet.height}, ${(png.length / 1024).toFixed(1)} KB`)
console.log(`cell ${cellW}x${cellH}; legs found per walking pose:`, JSON.stringify(legCount))
