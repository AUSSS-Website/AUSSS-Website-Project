// Builds Dash's Christmas sheet (hat and jumper) from the drawn one. Run once
// after the drawing changes:
//   node scripts/holiday/make-christmas-dash.mjs
//
// The drawing (_source/Dash/Christmas Dash.png, not in the repository) is pixel
// art blown up on a clear ground, about 3.8 of its pixels to a drawn one, but
// not evenly: the squares are three to five wide. So each pose finds its own
// grid, the lines that best follow the steps in colour, and is read back to one
// pixel a square.
//
// The result is laid out exactly as the plain sheet (src/lib/dashSheet.js: the
// same rows, poses and cell), so Dash.jsx only has to change the picture and
// the footfalls. As there:
//   - walking left is walking right mirrored, so the drawing's left-hand rows
//     are not used;
//   - the drawn poses of a walk hardly differ, so one is used and its legs and
//     tail are moved here. Each is bent from where it joins the body (nothing
//     there, the full step at the foot), so it never comes away from him;
//   - standing and sleeping keep one body, and only the eyes and the "zzz"
//     come from the other poses, so he holds still.
// The diagonals are the drawing's own, not turned copies.
import fs from 'node:fs/promises'
import { createCanvas, loadImage } from '@napi-rs/canvas'

const SRC = '_source/Dash/Christmas Dash.png'
const OUT_IMG = 'src/assets/christmas/dash-christmas.png'
const OUT_JS = 'src/components/christmas/dashChristmasSheet.js'

const plain = await fs.readFile('src/lib/dashSheet.js', 'utf8')
const measure = (key) => JSON.parse(plain.match(new RegExp(`^  ${key}: (.+),$`, 'm'))[1])
const [COLS, ROWS, POSES, CW, CH] = ['cols', 'rows', 'poses', 'cellW', 'cellH'].map(measure)

// Where each pose is in the picture: x0, y0, x1, y1.
const BOXES = {
  walkDown: [532, 32, 685, 263],
  walkUp: [531, 294, 685, 556],
  walkRight: [350, 612, 668, 762],
  walkDownRight: [789, 1029, 1023, 1225], // the second: the first has lost its tail's tip
  walkUpRight: [758, 1525, 1017, 1728],
  idle: [490, 2020, 651, 2239],
  sleep: [443, 2296, 680, 2466],
}
const HALF_SHUT = 313 // how far right of the open-eyed pose the others are
const SHUT = 625

const img = await loadImage(SRC)
const W = img.width
const canvas = createCanvas(W, img.height)
canvas.getContext('2d').drawImage(img, 0, 0)
const data = canvas.getContext('2d').getImageData(0, 0, W, img.height).data
const solidAt = (x, y) => data[(y * W + x) * 4 + 3] > 128

// The grid lines along one axis: a path of steps of 3, 4 or 5 that passes
// through the strongest edges.
function lines([x0, y0, x1, y1], vertical) {
  const lo = (vertical ? y0 : x0) - 2
  const n = (vertical ? y1 : x1) + 4 - lo
  const edge = new Float64Array(n)
  for (let y = y0 - 2; y <= y1 + 2; y++) {
    for (let x = x0 - 2; x <= x1 + 2; x++) {
      const [px, py] = vertical ? [x, y - 1] : [x - 1, y]
      const a = solidAt(x, y)
      const b = solidAt(px, py)
      if (!a && !b) continue
      const i = (y * W + x) * 4
      const j = (py * W + px) * 4
      const step = Math.abs(data[i] - data[j]) + Math.abs(data[i + 1] - data[j + 1]) + Math.abs(data[i + 2] - data[j + 2])
      edge[(vertical ? y : x) - lo] += a !== b ? 250 : Math.min(200, step)
    }
  }
  const mean = edge.reduce((a, b) => a + b) / n
  const best = new Float64Array(n).fill(-Infinity)
  const prev = new Int32Array(n).fill(-1)
  for (let k = 0; k < n; k++) {
    if (k < 5) best[k] = edge[k] / mean
    for (const s of [3, 4, 5]) {
      if (k < s) continue
      const v = best[k - s] + edge[k] / mean - (s === 5 ? 1.8 : 1)
      if (v > best[k]) [best[k], prev[k]] = [v, k - s]
    }
  }
  let k = n - 1
  for (let q = n - 5; q < n; q++) if (best[q] > best[k]) k = q
  const out = []
  for (; k >= 0; k = prev[k]) out.push(k + lo)
  return out.reverse()
}

// A pose as a grid of colours (null: clear), each the middle colour of its
// square, the square's own middle counting for more than its blurred rim.
function read(X, Y, shift = 0) {
  const mid = (list) => list.sort((a, b) => a - b)[list.length >> 1]
  const px = Array.from({ length: Y.length - 1 }, (_, j) =>
    Array.from({ length: X.length - 1 }, (_, i) => {
      let all = 0
      let inside = 0
      const rgb = [[], [], []]
      for (let y = Y[j]; y < Y[j + 1]; y++) {
        for (let x = X[i]; x < X[i + 1]; x++) {
          all++
          if (!solidAt(x + shift, y)) continue
          inside++
          const rim = x === X[i] || x === X[i + 1] - 1 || y === Y[j] || y === Y[j + 1] - 1
          for (let c = 0; c < 3; c++) {
            const v = data[(y * W + x + shift) * 4 + c]
            rgb[c].push(v)
            if (!rim) rgb[c].push(v, v)
          }
        }
      }
      return inside * 2 < all ? null : rgb.map((l) => Math.min(255, Math.round(mid(l) / 4) * 4))
    }),
  )
  return px
}

// His body is the largest piece; whatever else is there (the "zzz", a flick of
// the tail) is returned apart.
function split(px) {
  const h = px.length
  const w = px[0].length
  const seen = new Set()
  const parts = []
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!px[y][x] || seen.has(y * w + x)) continue
      const part = []
      const stack = [[x, y]]
      seen.add(y * w + x)
      while (stack.length) {
        const [a, b] = stack.pop()
        part.push([a, b])
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const [nx, ny] = [a + dx, b + dy]
            if (!px[ny]?.[nx] || seen.has(ny * w + nx)) continue
            seen.add(ny * w + nx)
            stack.push([nx, ny])
          }
        }
      }
      parts.push(part)
    }
  }
  parts.sort((a, b) => b.length - a.length)
  const pick = (list) => {
    const out = px.map((row) => row.map(() => null))
    for (const [x, y] of list) out[y][x] = px[y][x]
    return out
  }
  return [pick(parts[0]), pick(parts.slice(1).flat())]
}

const sheet = createCanvas(CW * COLS, CH * ROWS.length)
const ctx = sheet.getContext('2d')
const out = ctx.createImageData(sheet.width, sheet.height)

// A pose set in a cell by its centre of weight, kept a pixel inside the edges.
const blank = () => Array.from({ length: CH }, () => Array(CW).fill(null))
function place(px) {
  let [n, sx, sy, x1, y1] = [0, 0, 0, 0, 0]
  let [x0, y0] = [Infinity, Infinity]
  px.forEach((row, y) =>
    row.forEach((c, x) => {
      if (!c) return
      n++
      sx += x
      sy += y
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }),
  )
  const fit = (mid, lo, hi, size) => Math.max(1 - lo, Math.min(size - 2 - hi, Math.round(size / 2 - mid)))
  return [fit(sx / n, x0, x1, CW), fit(sy / n, y0, y1, CH)]
}
function stamp(cell, px, [ox, oy]) {
  px.forEach((row, y) => row.forEach((c, x) => c && cell[y + oy]?.[x + ox] !== undefined && (cell[y + oy][x + ox] = c)))
}

// Bends the part of a cell inside `box`: each pixel looks back along
// `move(t)`, where t is 0 at `from` and 1 at `to` along the axis. `copy` leaves
// the part where it is too; `over` draws it on top of him and not behind.
function bend(cell, off, { box, axis, from, to }, move, { copy = false, over = false, dim = 1, lift = 0 } = {}) {
  const [x0, y0, x1, y1] = box
  const part = new Map()
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const c = cell[y + off[1]]?.[x + off[0]]
      if (!c) continue
      part.set(`${x},${y}`, c)
      if (!copy) cell[y + off[1]][x + off[0]] = null
    }
  }
  const R = 7
  for (let y = y0 - R; y <= y1 + R; y++) {
    for (let x = x0 - R; x <= x1 + R; x++) {
      const t = Math.max(0, Math.min(1, ((axis === 'x' ? x : y) - from) / (to - from)))
      const [dx, dy] = move(t)
      const c = part.get(`${x - Math.round(dx)},${y + lift - Math.round(dy)}`)
      const [cx, cy] = [x + off[0], y + off[1]]
      if (!c || cx < 0 || cy < 0 || cx >= CW || cy >= CH) continue
      if (cell[cy][cx] && !over) continue
      cell[cy][cx] = c.map((v) => Math.round(v * dim))
    }
  }
}

// Where a leg is at each beat of its stride, along the way he goes: down and
// sliding back for six, then up and forward again for two.
const PLACE = [3, 2, 1, 0, -1, -2, 0, 2]
const LIFTED = (beat) => beat > 5
// Measures are in each pose's own pixels, read off the drawing. `start` is the
// leg's place in the stride: hind left 0, fore left 2, hind right 4, fore
// right 6. `sole` is where the foot stands.
const WALKS = {
  walkDown: {
    step: [0, 1],
    legs: [
      { box: [0, 20, 5, 35], axis: 'x', from: 6, to: 1, start: 4, tuck: 1, sole: [2, 32] },
      { box: [35, 20, 40, 35], axis: 'x', from: 34, to: 39, start: 0, tuck: -1, sole: [37, 32] },
      { box: [0, 36, 6, 51], axis: 'x', from: 7, to: 1, start: 6, tuck: 1, sole: [3, 48] },
      { box: [33, 36, 40, 51], axis: 'x', from: 32, to: 38, start: 2, tuck: -1, sole: [36, 48] },
    ],
    tail: { box: [0, 0, 40, 18], axis: 'y', from: 19, to: 0, sway: [3, 0] },
  },
  walkUp: {
    step: [0, -1],
    legs: [
      { box: [0, 26, 6, 40], axis: 'x', from: 7, to: 1, start: 2, tuck: 1, sole: [2, 31] },
      { box: [35, 26, 41, 40], axis: 'x', from: 34, to: 40, start: 6, tuck: -1, sole: [39, 31] },
      { box: [0, 49, 9, 62], axis: 'x', from: 10, to: 4, start: 0, tuck: 1, sole: [6, 58] },
      { box: [32, 49, 41, 62], axis: 'x', from: 31, to: 37, start: 4, tuck: -1, sole: [35, 58] },
    ],
    tail: { box: [11, 56, 31, 72], axis: 'y', from: 55, to: 71, sway: [3, 0] },
  },
  walkRight: {
    step: [1.4, 0],
    legs: [
      { box: [26, 33, 34, 39], axis: 'y', from: 31, to: 38, start: 4, far: true, sole: [30, 38] },
      { box: [45, 35, 60, 42], axis: 'y', from: 33, to: 40, start: 6, far: true, copy: true, sole: [54, 39] },
      { box: [14, 32, 25, 41], axis: 'y', from: 31, to: 39, start: 0, over: true, sole: [22, 40] },
      { box: [45, 35, 60, 42], axis: 'y', from: 33, to: 40, start: 2, over: true, sole: [54, 41] },
    ],
    tail: { box: [0, 0, 16, 31], axis: 'x', from: 17, to: 1, sway: [0, 2] },
  },
  walkDownRight: {
    step: [1, 0.6],
    legs: [
      { box: [3, 34, 15, 47], axis: 'y', from: 32, to: 45, start: 0, over: true, sole: [10, 45] },
      { box: [22, 49, 36, 58], axis: 'y', from: 47, to: 56, start: 4, over: true, sole: [30, 56] },
    ],
    tail: { box: [0, 0, 14, 16], axis: 'y', from: 17, to: 0, sway: [2, 0] },
  },
  walkUpRight: {
    step: [1, -0.6],
    legs: [
      { box: [14, 53, 24, 55], axis: 'y', from: 51, to: 54, start: 4, far: true, sole: [19, 54] },
      { box: [26, 47, 42, 59], axis: 'y', from: 45, to: 56, start: 0, over: true, sole: [36, 57] },
      { box: [52, 40, 65, 48], axis: 'y', from: 38, to: 46, start: 4, over: true, sole: [59, 47] },
    ],
    tail: { box: [0, 30, 18, 51], axis: 'x', from: 19, to: 1, sway: [0, 2] },
  },
}
const WAG = {
  idle: { box: [0, 0, 45, 16], axis: 'y', from: 17, to: 0, sway: [3, 0] },
  sleep: { box: [50, 8, 63, 46], axis: 'x', from: 50, to: 62, sway: [0, 1] },
}
const wag = (cell, off, tail, col, poses) => {
  const s = Math.sin((2 * Math.PI * col) / poses)
  bend(cell, off, tail, (t) => tail.sway.map((v) => v * s * t ** 1.5))
}
// After the bending: a one-pixel gap it opened inside him is closed, and where
// a moved part was left without its dark outline the outline is drawn again.
const INK = [0, 0, 0]
function finish(cell, off, boxes, before) {
  const near = (x, y) =>
    boxes.some(([x0, y0, x1, y1]) => x >= x0 + off[0] - 5 && x <= x1 + off[0] + 5 && y >= y0 + off[1] - 5 && y <= y1 + off[1] + 5)
  const each = (fn) => {
    const add = []
    for (let y = 1; y < CH - 1; y++) for (let x = 1; x < CW - 1; x++) if (!cell[y][x] && near(x, y) && fn(x, y)) add.push([x, y])
    for (const [x, y] of add) cell[y][x] = INK
  }
  each((x, y) => before[y][x] && ((cell[y - 1][x] && cell[y + 1][x]) || (cell[y][x - 1] && cell[y][x + 1])))
  const light = (c) => c && c[0] + c[1] + c[2] > 270
  each((x, y) => [cell[y - 1][x], cell[y + 1][x], cell[y][x - 1], cell[y][x + 1]].some(light))
}
function save(name, col, cell) {
  const r = ROWS.indexOf(name)
  cell.forEach((row, y) =>
    row.forEach((c, x) => c && out.data.set([...c, 255], ((r * CH + y) * sheet.width + col * CW + x) * 4)),
  )
}

const footfalls = {}
for (const [name, walk] of Object.entries(WALKS)) {
  const [body] = split(read(lines(BOXES[name], false), lines(BOXES[name], true)))
  const off = place(body)
  footfalls[name] = []
  for (let col = 0; col < POSES[name]; col++) {
    const cell = blank()
    stamp(cell, body, off)
    const marks = []
    for (const leg of walk.legs) {
      const beat = (col - leg.start + 8) % 8
      const step = walk.step.map((v) => v * PLACE[beat])
      const up = LIFTED(beat)
      bend(
        cell,
        off,
        leg,
        // A lifted foot is tucked in towards him from above, raised from the side.
        (t) => [step[0] * t + (up && leg.tuck ? leg.tuck * t : 0), step[1] * t - (up && !leg.tuck ? t : 0)],
        { copy: leg.copy, over: leg.over, dim: leg.copy ? 0.85 : 1, lift: leg.copy ? 2 : 0 },
      )
      if (beat === 0) marks.push([0, 1].map((k) => Math.round((leg.sole[k] + off[k] + step[k] + 0.5) * 2) / 2))
    }
    wag(cell, off, walk.tail, col, POSES[name])
    const before = blank()
    stamp(before, body, off)
    finish(cell, off, [...walk.legs.map((leg) => leg.box), walk.tail.box], before)
    footfalls[name].push(marks)
    save(name, col, cell)
  }
}

{
  const X = lines(BOXES.idle, false)
  const Y = lines(BOXES.idle, true)
  const [open] = split(read(X, Y))
  const off = place(open)
  for (let col = 0; col < POSES.idle; col++) {
    const cell = blank()
    stamp(cell, open, off)
    wag(cell, off, WAG.idle, col, POSES.idle)
    finish(cell, off, [WAG.idle.box], cell)
    save('idle', col, cell)
  }
  // The blink, in the order Dash.jsx plays it: open, open, half shut, shut.
  for (const [col, shift] of [0, 0, HALF_SHUT, SHUT].entries()) {
    const cell = blank()
    stamp(cell, open, off)
    if (shift) {
      const eyes = read(X, Y, shift).map((row, y) => row.map((c, x) => (y >= 31 && y <= 41 && x >= 10 && x <= 34 ? c : null)))
      stamp(cell, eyes, off)
    }
    save('blink', col, cell)
  }
}
{
  const [body, zzz] = split(read(lines(BOXES.sleep, false), lines(BOXES.sleep, true)))
  const off = place(body)
  // The "zzz" as the drawing plays it: there, there, gone, and drifted up.
  for (const [col, drift] of [[0, 0], [0, 0], null, [1, -2]].entries()) {
    const cell = blank()
    stamp(cell, body, off)
    wag(cell, off, WAG.sleep, col, POSES.sleep)
    if (drift) stamp(cell, zzz, [off[0] + drift[0], off[1] + drift[1]])
    save('sleep', col, cell)
  }
}

ctx.putImageData(out, 0, 0)
const png = await sheet.encode('png')
await fs.writeFile(OUT_IMG, png)
await fs.writeFile(
  OUT_JS,
  `// Written by scripts/holiday/make-christmas-dash.mjs: Dash in his Christmas hat
// and jumper. The rows, poses and cell are those of src/lib/dashSheet.js; only
// the picture and the places his feet land differ. Do not edit by hand.
import src from '../../assets/christmas/dash-christmas.png'

export const DASH_CHRISTMAS = {
  src,
  footfalls: ${JSON.stringify(footfalls)},
}
`,
)
console.log(`${OUT_IMG}: ${sheet.width}x${sheet.height}, ${(png.length / 1024).toFixed(1)} KB`)

// The same cell of both sheets should hold him at about the same place and size.
const old = createCanvas(sheet.width, sheet.height)
old.getContext('2d').drawImage(await loadImage('src/assets/mascot/dash-sprites.png'), 0, 0)
const before = old.getContext('2d').getImageData(0, 0, sheet.width, sheet.height).data
const extent = (d, r) => {
  let [x0, y0, x1, y1] = [CW, CH, 0, 0]
  for (let y = 0; y < CH; y++) {
    for (let x = 0; x < CW; x++) {
      if (!d[((r * CH + y) * sheet.width + x) * 4 + 3]) continue
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }
  }
  return `x ${x0}-${x1} y ${y0}-${y1}`
}
ROWS.forEach((name, r) => console.log(name.padEnd(14), 'plain', extent(before, r).padEnd(18), 'christmas', extent(out.data, r)))
