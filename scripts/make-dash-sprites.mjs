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
// Two rows are made here rather than cut out: the diagonal walks. Seen from
// above, walking down-right is walking down turned 45 degrees, so those rows
// are the walk down and the walk up, legs and all, turned (the left-hand
// diagonals are the same, mirrored, as walking left is).
//
// The script also records where each foot touches the ground in every
// walking pose, so his pawprints fall where his paws are.
//
// Output: src/assets/mascot/dash-sprites.png (imported, so the built file's
// name carries a hash of its content and a new drawing is never mistaken for
// an old one a browser has kept), and src/lib/dashSheet.js with
// the sheet's measures and the footfalls for the component
// (src/components/Dash.jsx).
import fs from 'node:fs/promises'
import path from 'node:path'
import { createCanvas, loadImage } from '@napi-rs/canvas'

const root = process.cwd()
const SRC = path.join(root, '_source/Dash/Gemini_Generated_Image_d3jnxwd3jnxwd3jn.jpg')
const OUT_IMG = path.join(root, 'src/assets/mascot/dash-sprites.png')
const OUT_JS = path.join(root, 'src/lib/dashSheet.js')

const DRAWN = ['walkDown', 'walkUp', 'walkRight', 'walkLeft', 'idle', 'sleep']
const KEPT = ['walkDown', 'walkUp', 'walkRight', 'idle', 'sleep']
const COLS = 4 // poses a row has in the drawing
// Poses in each walking row of the sheet: enough for every leg to have a
// place of its own in each (see step 5).
const WALK_COLS = 8
const WALKS = ['walkDown', 'walkUp', 'walkRight']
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

const DIAGONALS = [
  // [new row, the row it is turned from, degrees clockwise]
  ['walkDownRight', 'walkDown', -45],
  ['walkUpRight', 'walkUp', 45],
]
// Standing is the drawing's open-eyed pose eight times over, its tail
// wagging (step 5b); the blink keeps the drawing's own four poses.
const SHEET_ROWS = [...KEPT, 'blink', ...DIAGONALS.map(([name]) => name)]
const POSES = {
  ...Object.fromEntries(SHEET_ROWS.map((name) => [name, WALK_COLS])),
  blink: COLS,
  sleep: COLS,
}
const sheet = createCanvas(cellW * WALK_COLS, cellH * SHEET_ROWS.length)
const sctx = sheet.getContext('2d')
const out = sctx.createImageData(sheet.width, sheet.height)
for (const [r, name] of [...KEPT, 'blink'].entries()) {
  // A walk is the drawing's first pose of it every time, with the legs
  // moved by step 5; standing is its open-eyed pose (the second); blinking
  // and sleeping are the drawing's own poses.
  const poses = WALKS.includes(name)
    ? Array.from({ length: WALK_COLS }, () => rows[name][0])
    : name === 'idle'
      ? Array.from({ length: WALK_COLS }, () => rows.idle[1])
      : rows[name === 'blink' ? 'idle' : name]
  for (const [c, p] of poses.entries()) {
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

// 5. The walk. The drawing's walking poses hardly differ, so on their own he
// seems to glide. Here the legs are found and moved: from above, they are
// the bumps on his sides; from the side, the bumps under his belly. Each leg
// keeps its own time, a quarter of a stride after the one before it (back
// left, front left, back right, front right, as a four-legged walk goes):
// it comes down forward, slides back as the body passes over it, then lifts
// and swings forward again. So in every pose each leg is somewhere else.
const STANCE = [3, 2, 1, 0, -1, -2] // drawn pixels along the body, foot down
const SWING = [0, 2] // the foot up, coming forward again
const PLACE = [...STANCE, ...SWING] // where a leg is at each beat of its stride
const LIFTED = (beat) => beat >= STANCE.length
const SIDE_STRETCH = 1.5 // from the side a leg swings further
const SIDE_HIP = 6 // rows above the belly line the swing starts from
// Each leg's start in the stride: hind left, fore left, hind right, fore right.
const START = { hind: { left: 0, right: WALK_COLS / 2 }, fore: { left: WALK_COLS / 4, right: (WALK_COLS * 3) / 4 } }
const beatOf = (leg, col) => (col - leg.start + WALK_COLS * 2) % WALK_COLS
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
  const legs = [] // { pixels: [[x, y, rgba]], start, side }
  const plants = [] // [x, y] of each foot that touches down in this pose
  const planted = (leg) => beatOf(leg, col) === 0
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

  const take = (inLeg, start, side) => {
    const pixels = []
    for (let y = 0; y < cellH; y++) {
      for (let x = 0; x < cellW; x++) {
        if (!solid(x, y) || !inLeg(x, y)) continue
        const o = at(x0 + x, y0 + y)
        pixels.push([x, y, out.data.slice(o, o + 4)])
      }
    }
    if (pixels.length) legs.push({ pixels, start, side })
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
        // His own left: on the screen's left when he walks up, its right when down.
        const left = (side < 0) === (headSign < 0)
        const start = START[front ? 'fore' : 'hind'][left ? 'left' : 'right']
        take((x, y) => y >= from && y <= to && base[y] !== null && side * x > base[y], start, side)
      }
    }
  } else {
    const profile = []
    for (let x = 0; x < cellW; x++) {
      let edge = -Infinity
      for (let y = 0; y < cellH; y++) if (solid(x, y)) edge = y
      profile.push(edge)
    }
    const { base, segments: found } = bumps(profile, 12)
    // Two legs side by side make one bump (the far hind leg peeps out just
    // behind the near one): it is split where the foot line dips between them.
    const segments = []
    for (const [from, to] of found) {
      let cut = null
      for (let x = from + 3; x <= to - 3 && cut === null; x++) {
        const left = Math.max(...profile.slice(from, x))
        const right = Math.max(...profile.slice(x + 1, to + 1))
        if (profile[x] < Math.min(left, right) && profile[x] <= profile[x - 1] && profile[x] <= profile[x + 1]) cut = x
      }
      if (cut === null) segments.push([from, to])
      else segments.push([from, cut], [cut + 1, to])
    }
    // Which leg a column under the belly belongs to: the one it is in, or
    // failing that the nearest within two columns.
    const owner = (x) => {
      let best = -1
      let gap = 3
      segments.forEach(([from, to], i) => {
        const d = x < from ? from - x : x > to ? x - to : 0
        if (d < gap) [best, gap] = [i, d]
      })
      return best
    }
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
        for (let x = x1; x <= x2; x++) {
          const rgba = out.data.slice(at(x0 + x, y0 + y), at(x0 + x, y0 + y) + 4)
          // Under the belly, only this leg's own pixels.
          if (y > belly && owner(x) !== i) rgba[3] = 0
          row.push(rgba)
        }
        rows.push(row)
      }
      const fore = ((from + to) / 2 - centre.x) * headSign > 0
      return { x1, x2, hip, belly, foot, rows, fore, lift: 0, far: false }
    })
    // Of two legs at the hind or the fore, the one reaching lower is the near
    // one, the other the far one. A pair with only its near leg drawn gets a
    // far one: the near one again, two rows higher and a shade darker, the way
    // the drawing has the far hind leg.
    const legsOut = []
    for (const fore of [false, true]) {
      const pair = swing.filter((leg) => leg.fore === fore).sort((p, q) => q.foot - p.foot)
      if (!pair.length) continue
      const near = pair[0]
      const far = pair[1] || {
        ...near,
        lift: 2,
        rows: near.rows.map((row) => row.map((rgba) => Uint8ClampedArray.from([rgba[0] * 0.85, rgba[1] * 0.85, rgba[2] * 0.85, rgba[3]]))),
      }
      // Facing right he shows his left side: the near legs are his left.
      const end = fore ? 'fore' : 'hind'
      legsOut.push({ ...near, far: false, start: START[end].left }, { ...far, far: true, start: START[end].right })
    }
    // Below the belly every old leg is cleared; above it the body stays, and
    // the sheared rows are drawn over it, so no gap opens.
    for (const leg of swing) {
      for (let y = leg.belly + 1; y <= leg.foot; y++) {
        for (let x = leg.x1; x <= leg.x2; x++) out.data.fill(0, at(x0 + x, y0 + y), at(x0 + x, y0 + y) + 4)
      }
    }
    // The far legs go behind (only where nothing is drawn yet), the near ones
    // over them.
    for (const leg of [...legsOut.filter((l) => l.far), ...legsOut.filter((l) => !l.far)]) {
      const beat = beatOf(leg, col)
      const shift = Math.round(PLACE[beat] * SIDE_STRETCH) * headSign
      const lifted = LIFTED(beat)
      leg.rows.forEach((row, k) => {
        const y = leg.hip + k
        const t = (y - leg.hip) / Math.max(1, leg.foot - leg.hip)
        const dx = Math.round(shift * t)
        const ny = y - leg.lift - (lifted && y > leg.belly ? 1 : 0)
        row.forEach((rgba, j) => {
          if (rgba[3] === 0) return
          const nx = leg.x1 + j + dx
          if (nx < 0 || nx >= cellW || ny < 0) return
          const o = at(x0 + nx, y0 + ny)
          if (leg.far && out.data[o + 3] > 0) return
          out.data.set(rgba, o)
        })
      })
      if (planted(leg)) {
        // The middle of the sole: the lowest row of the leg, moved a full step.
        const sole = leg.rows[leg.rows.length - 1]
        const xs = sole.map((rgba, j) => (rgba[3] ? leg.x1 + j + shift : null)).filter((x) => x !== null)
        if (xs.length) plants.push([xs.reduce((p, q) => p + q, 0) / xs.length + 0.5, leg.foot - leg.lift + 0.5])
      }
    }
    return plants
  }

  // Lift the legs out, then put each back where this pose has it.
  for (const leg of legs) for (const [x, y] of leg.pixels) out.data.fill(0, at(x0 + x, y0 + y), at(x0 + x, y0 + y) + 4)
  for (const leg of legs) {
    const beat = beatOf(leg, col)
    const shift = PLACE[beat] * headSign
    // A lifted foot is tucked a pixel in towards him, so it looks raised.
    const tuck = LIFTED(beat) ? -leg.side : 0
    for (const [x, y, rgba] of leg.pixels) {
      const nx = x + tuck
      const ny = y + shift
      if (nx < 0 || ny < 0 || nx >= cellW || ny >= cellH) continue
      const o = at(x0 + nx, y0 + ny)
      if (out.data[o + 3] > 0) continue // behind the body
      out.data.set(rgba, o)
    }
    if (planted(leg)) {
      // The middle of the outermost edge of the foot.
      const reach = Math.max(...leg.pixels.map(([x]) => leg.side * x))
      const tip = leg.pixels.filter(([x]) => leg.side * x >= reach - 1)
      const x = tip.reduce((a, [px]) => a + px, 0) / tip.length + 0.5
      const y = tip.reduce((a, [, py]) => a + py, 0) / tip.length + shift + 0.5
      plants.push([x - leg.side * 1.5, y])
    }
  }
  return plants
}

const footfalls = {}
for (const [name, mode, headSign] of [
  ['walkDown', 'top', 1],
  ['walkUp', 'top', -1],
  ['walkRight', 'side', 1],
]) {
  const row = KEPT.indexOf(name)
  footfalls[name] = Array.from({ length: WALK_COLS }, (_, col) => walkCell(row, col, mode, headSign))
}

// 5b. The tail wags, in every row but the blink: one swing each way a
// stride when he walks, the same pace standing, slow and small asleep. The
// tail is a box of the cell, from its root (where it leaves the body, which
// stays still) to its tip; each line across it is moved sideways by more the
// nearer it is the tip, so the outline bends and does not break. The first
// pose of each row is the tail at rest, which is what reduced motion shows.
// Boxes are in the cell's own pixels, read off the drawing.
const TAILS = {
  // From above, walking down or standing: the tip points up behind his head.
  walkDown: { along: 'y', root: 24, tip: 2, box: [0, 0, cellW, 24], amp: 3 },
  idle: { along: 'y', root: 26, tip: 3, box: [0, 0, cellW, 26], amp: 3 },
  // From above, walking up: the tail trails below him.
  walkUp: { along: 'y', root: 54, tip: 72, box: [0, 54, cellW, cellH], amp: 3 },
  // From the side: the long taper at the back, swaying up and down.
  walkRight: { along: 'x', root: 17, tip: 2, box: [0, 0, 17, cellH], amp: 2 },
  // Curled up asleep: the curl round his right side, a pixel each way.
  sleep: { along: 'x', root: 66, tip: 80, box: [66, 16, cellW, cellH], amp: 1 },
}
function wagCell(name, col) {
  const tail = TAILS[name]
  const r = SHEET_ROWS.indexOf(name)
  const sway = Math.sin((2 * Math.PI * col) / POSES[name])
  const [bx0, by0, bx1, by1] = tail.box
  const cell = (x, y) => at(col * cellW + x, r * cellH + y)
  const moved = []
  for (let y = by0; y < by1; y++) {
    for (let x = bx0; x < bx1; x++) {
      const o = cell(x, y)
      if (!out.data[o + 3]) continue
      const along = tail.along === 'y' ? y : x
      const t = Math.min(1, Math.max(0, (along - tail.root) / (tail.tip - tail.root)))
      const shift = Math.round(tail.amp * t ** 1.5 * sway)
      if (!shift) continue
      moved.push([x, y, shift, out.data.slice(o, o + 4)])
    }
  }
  for (const [x, y] of moved) out.data.fill(0, cell(x, y), cell(x, y) + 4)
  for (const [x, y, shift, rgba] of moved) {
    // Lines across the tail move sideways to it: rows for a tail along y,
    // columns for one along x.
    const nx = tail.along === 'y' ? x + shift : x
    const ny = tail.along === 'y' ? y : y + shift
    if (nx < 0 || ny < 0 || nx >= cellW || ny >= cellH) continue
    out.data.set(rgba, cell(nx, ny))
  }
}
for (const name of Object.keys(TAILS)) for (let col = 0; col < POSES[name]; col++) wagCell(name, col)

// 6. The diagonals: each walking pose turned about the middle of its cell.
// Turning pixel art a pixel at a time breaks its outline, so the pose is
// sampled four times finer, turned, and each pixel takes the colour most of
// its sixteen samples have (clear if most are clear).
const FINE = 4
function turnCell(fromRow, toRow, col, degrees) {
  const angle = (degrees * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const cx = cellW / 2
  const cy = cellH / 2
  // His outline is left out of the turn (a turned one-pixel line breaks up)
  // and drawn again round the turned shape. The outline is the dark pixels on
  // his edge; dark pixels inside him (eyes, mouth) are turned like the rest.
  const src = (x, y) => at(col * cellW + x, fromRow * cellH + y)
  const filled = (x, y) => x >= 0 && y >= 0 && x < cellW && y < cellH && out.data[src(x, y) + 3] > 0
  const dark = (x, y) => out.data[src(x, y)] + out.data[src(x, y) + 1] + out.data[src(x, y) + 2] < 150
  const rim = new Uint8Array(cellW * cellH)
  for (let y = 0; y < cellH; y++) {
    for (let x = 0; x < cellW; x++) {
      if (!filled(x, y) || !dark(x, y)) continue
      let open = false
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!filled(x + dx, y + dy)) open = true
      if (open) rim[y * cellW + x] = 1
    }
  }
  for (let y = 0; y < cellH; y++) {
    for (let x = 0; x < cellW; x++) {
      const votes = new Map()
      let clear = 0
      for (let sy = 0; sy < FINE; sy++) {
        for (let sx = 0; sx < FINE; sx++) {
          // Where this sample came from, turned back the other way.
          const dx = x + (sx + 0.5) / FINE - cx
          const dy = y + (sy + 0.5) / FINE - cy
          const fx = Math.floor(cx + dx * cos + dy * sin)
          const fy = Math.floor(cy - dx * sin + dy * cos)
          if (fx < 0 || fy < 0 || fx >= cellW || fy >= cellH) {
            clear++
            continue
          }
          const o = src(fx, fy)
          if (out.data[o + 3] === 0 || rim[fy * cellW + fx]) {
            clear++
            continue
          }
          const key = (out.data[o] << 16) | (out.data[o + 1] << 8) | out.data[o + 2]
          votes.set(key, (votes.get(key) || 0) + 1)
        }
      }
      if (clear * 2 >= FINE * FINE) continue
      let best = 0
      let most = 0
      for (const [key, n] of votes) if (n > most) [best, most] = [key, n]
      out.data.set([best >> 16, (best >> 8) & 255, best & 255, 255], at(col * cellW + x, toRow * cellH + y))
    }
  }
  // A pixel left on its own by the turn is dropped; then the outline goes
  // round the outside of what is left, a pixel wide.
  const dst = (x, y) => at(col * cellW + x, toRow * cellH + y)
  const solid = (x, y) => x >= 0 && y >= 0 && x < cellW && y < cellH && out.data[dst(x, y) + 3] > 0
  const neighbours = (x, y) => [solid(x - 1, y), solid(x + 1, y), solid(x, y - 1), solid(x, y + 1)].filter(Boolean).length
  const lone = []
  for (let y = 0; y < cellH; y++) for (let x = 0; x < cellW; x++) if (solid(x, y) && neighbours(x, y) < 2) lone.push([x, y])
  for (const [x, y] of lone) out.data.fill(0, dst(x, y), dst(x, y) + 4)
  const ring = []
  for (let y = 0; y < cellH; y++) for (let x = 0; x < cellW; x++) if (!solid(x, y) && neighbours(x, y) > 0) ring.push([x, y])
  for (const [x, y] of ring) out.data.set(outline, dst(x, y))
}
// The outline's colour: the commonest dark colour in the walk down.
const outline = (() => {
  const count = new Map()
  const row = SHEET_ROWS.indexOf('walkDown')
  for (let y = 0; y < cellH; y++) {
    for (let x = 0; x < cellW; x++) {
      const o = at(x, row * cellH + y)
      if (!out.data[o + 3] || out.data[o] + out.data[o + 1] + out.data[o + 2] > 150) continue
      const key = `${out.data[o] >> 4},${out.data[o + 1] >> 4},${out.data[o + 2] >> 4}`
      const was = count.get(key) || { n: 0, rgba: out.data.slice(o, o + 4) }
      was.n++
      count.set(key, was)
    }
  }
  return [...count.values()].sort((a, b) => b.n - a.n)[0].rgba
})()
const turn = (degrees) => ([x, y]) => {
  const angle = (degrees * Math.PI) / 180
  const dx = x - cellW / 2
  const dy = y - cellH / 2
  return [cellW / 2 + dx * Math.cos(angle) - dy * Math.sin(angle), cellH / 2 + dx * Math.sin(angle) + dy * Math.cos(angle)]
}
for (const [name, from, degrees] of DIAGONALS) {
  const toRow = SHEET_ROWS.indexOf(name)
  for (let col = 0; col < WALK_COLS; col++) turnCell(SHEET_ROWS.indexOf(from), toRow, col, degrees)
  footfalls[name] = footfalls[from].map((list) => list.map(turn(degrees)))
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
import src from '../assets/mascot/dash-sprites.png'

export const DASH_SHEET = {
  src,
  // Poses in each row (standing and sleeping have fewer than walking).
  cols: ${WALK_COLS},
  poses: ${JSON.stringify(POSES)},
  rows: ${JSON.stringify(SHEET_ROWS)},
  cellW: ${cellW},
  cellH: ${cellH},
  // Per walking row, per pose: where each foot that touches down in that pose
  // lands, in the cell's own pixels.
  footfalls: ${JSON.stringify(
    Object.fromEntries(
      Object.entries(footfalls).map(([name, poses]) => [
        name,
        poses.map((list) => list.map(([x, y]) => [Math.round(x * 2) / 2, Math.round(y * 2) / 2])),
      ]),
    ),
  )},
}
`,
)

console.log(`${path.relative(root, OUT_IMG)}: ${sheet.width}x${sheet.height}, ${(png.length / 1024).toFixed(1)} KB`)
console.log(`cell ${cellW}x${cellH}; footfalls per walking pose:`, Object.entries(footfalls).map(([n, p]) => `${n} ${p.map((l) => l.length).join('')}`).join(', '))
