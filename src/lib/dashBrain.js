// What Dash does and where he goes, with no DOM in here: the component
// (src/components/Dash.jsx) measures the page and plays what these functions
// hand back, and the tests (dashBrain.test.js) check them with a fixed dice.

// Between two numbers, by a dice roll in [0, 1).
export const between = (min, max, roll = Math.random) => min + (max - min) * roll()

// Which row of the sheet a walk plays: the nearest of eight directions. The
// rows facing left are the ones facing right, mirrored.
const COMPASS = [
  { row: 'walkRight', flip: false }, // east
  { row: 'walkDownRight', flip: false },
  { row: 'walkDown', flip: false },
  { row: 'walkDownRight', flip: true },
  { row: 'walkRight', flip: true }, // west
  { row: 'walkUpRight', flip: true },
  { row: 'walkUp', flip: false },
  { row: 'walkUpRight', flip: false },
]
export function rowFor(dx, dy) {
  const eighth = Math.round(Math.atan2(dy, dx) / (Math.PI / 4))
  return { ...COMPASS[(eighth + 8) % 8] }
}

// Where on the screen the feet that touch down in a pose land: `points` are
// in the cell's own pixels (DASH_SHEET.footfalls), mirrored with him.
export function feetOnScreen(points, pos, scale, flip, cellW) {
  return points.map(([x, y]) => ({ x: pos.x + (flip ? cellW - x : x) * scale, y: pos.y + y * scale }))
}

// The eight ways he can face, as unit steps.
const DIAG = Math.SQRT1_2
const EIGHT_WAYS = [
  { x: 1, y: 0 },
  { x: DIAG, y: DIAG },
  { x: 0, y: 1 },
  { x: -DIAG, y: DIAG },
  { x: -1, y: 0 },
  { x: -DIAG, y: -DIAG },
  { x: 0, y: -1 },
  { x: DIAG, y: -DIAG },
]

// How far along `dir` from `from` lies inside the box: [nearest, furthest],
// or null when that way never enters it.
function alongInside(from, dir, box) {
  let lo = 0
  let hi = Infinity
  for (const [p, d, min, max] of [
    [from.x, dir.x, box.minX, box.maxX],
    [from.y, dir.y, box.minY, box.maxY],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (p < min || p > max) return null
      continue
    }
    const a = (min - p) / d
    const b = (max - p) / d
    lo = Math.max(lo, Math.min(a, b))
    hi = Math.min(hi, Math.max(a, b))
  }
  return lo <= hi ? [lo, hi] : null
}

// Where he walks to next: a spot inside `bounds` (the furthest his top-left
// corner may go each way), a fair distance away along one of the eight ways
// he has poses for, so the pose he walks in is the way he goes. `blocked`
// says how much of the spot, or of the way there, lies on something the
// reader clicks (0 for none): a clear spot on a clear way is taken at once,
// and failing that the least blocked of the tries.
export function pickWaypoint({ from, bounds, size, blocked = () => 0, roll = Math.random, tries = 24 }) {
  const box = {
    minX: bounds.minX,
    maxX: Math.max(bounds.minX, bounds.maxX),
    minY: bounds.minY,
    maxY: Math.max(bounds.minY, bounds.maxY),
  }
  const reach = Math.hypot(box.maxX - box.minX, box.maxY - box.minY)
  const least = Math.min(Math.max(size.w, size.h) * 1.5, reach / 3)
  let best = null
  for (let i = 0; i < tries; i++) {
    const dir = EIGHT_WAYS[Math.floor(roll() * 8) % 8]
    const span = alongInside(from, dir, box)
    if (!span) continue
    const near = Math.max(span[0], least)
    if (near > span[1]) continue
    const far = near + roll() * (span[1] - near)
    const to = { x: from.x + dir.x * far, y: from.y + dir.y * far }
    const score = blocked(to, from)
    if (score === 0) return to
    if (!best || score < best.score) best = { ...to, score }
  }
  if (best) return { x: best.x, y: best.y }
  // Nowhere far enough: the furthest he can go any way, or stay put.
  let out = null
  for (const dir of EIGHT_WAYS) {
    const span = alongInside(from, dir, box)
    if (span && span[1] > 0.5 && (!out || span[1] > out.far)) out = { far: span[1], dir }
  }
  if (out) return { x: from.x + out.dir.x * out.far, y: from.y + out.dir.y * out.far }
  return {
    x: Math.min(Math.max(from.x, box.minX), box.maxX),
    y: Math.min(Math.max(from.y, box.minY), box.maxY),
  }
}

// The way to a spot someone chose for him, in legs he has poses for: on the
// slant first, as far as the nearer of the two distances, then straight on.
// Legs too short to see are left out.
export function eightWayLegs(from, to) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const d = Math.min(Math.abs(dx), Math.abs(dy))
  const bend = { x: from.x + Math.sign(dx) * d, y: from.y + Math.sign(dy) * d }
  const legs = []
  if (d >= 1) legs.push(bend)
  if (Math.hypot(to.x - bend.x, to.y - bend.y) >= 1 || !legs.length) legs.push({ x: to.x, y: to.y })
  return legs
}

// Where he curls up in the header bar when sent to bed: the first stretch of
// the bar, from the logo on, with nothing drawn in it and room for him and
// `pad` either side. `bar` is the bar's box, `taken` the boxes of what is in
// it, `from` where to start looking (the logo's right edge), all
// {left, right, top, bottom} on the screen. Null when there is no room.
export function napSpot({ bar, taken, from = bar.left, size, pad = 12 }) {
  const inBar = taken
    .filter((r) => r.right > r.left && r.top < bar.bottom && r.bottom > bar.top)
    .map((r) => [Math.max(bar.left, r.left), Math.min(bar.right, r.right)])
    .sort((a, b) => a[0] - b[0])
  let x = Math.max(bar.left, from)
  for (const [l, r] of [...inBar, [bar.right, bar.right]]) {
    if (r <= x) continue
    if (l - x >= size.w + pad * 2) {
      return { x: x + pad, y: bar.top + (bar.bottom - bar.top - size.h) / 2 }
    }
    x = Math.max(x, r)
  }
  return null
}

// When napSpot finds no stretch of the bar wide enough for him (a phone, with
// Back, the cart and the menu in the bar), the widest stretch past `from`,
// and how much smaller he must be to lie in it, `pad` clear of either side:
// { x, y, k } with k at most 1, his top-left centred in the stretch. Null when
// even that would make him narrower than `minW` (he then sleeps under the
// bar's edge instead).
export function squeezeSpot({ bar, taken, from = bar.left, size, pad = 6, minW = 40 }) {
  const inBar = taken
    .filter((r) => r.right > r.left && r.top < bar.bottom && r.bottom > bar.top)
    .map((r) => [Math.max(bar.left, r.left), Math.min(bar.right, r.right)])
    .sort((a, b) => a[0] - b[0])
  let x = Math.max(bar.left, from)
  let best = null
  for (const [l, r] of [...inBar, [bar.right, bar.right]]) {
    if (r <= x) continue
    if (l > x && (!best || l - x > best.right - best.left)) best = { left: x, right: l }
    x = Math.max(x, r)
  }
  if (!best) return null
  const room = best.right - best.left - pad * 2
  const k = Math.min(1, room / size.w)
  if (size.w * k < minW) return null
  const w = size.w * k
  const h = size.h * k
  return { x: best.left + pad + (room - w) / 2, y: bar.top + (bar.bottom - bar.top - h) / 2, k }
}

// Where he sleeps under the Christmas tree: curled up at the back of its red
// skirt, against the trunk, between it and the presents on the right. `tree` is the drawing's box, `size` his
// cell's, whose sleeping pose has its middle and its lowest row here:
const ASLEEP = { mid: 45 / 92, floor: 54 / 74 }
export function treeSpot(tree, size) {
  return {
    x: tree.left + tree.width * 0.605 - size.w * ASLEEP.mid,
    y: tree.top + tree.height * 0.945 - size.h * ASLEEP.floor,
  }
}

// A line from `list`, never the one he said last when there is another.
export function pickPrompt(list, last, roll = Math.random) {
  if (!list.length) return ''
  const pool = list.length > 1 ? list.filter((line) => line !== last) : list
  return pool[Math.floor(roll() * pool.length)]
}

// Where the speech bubble goes: above him, or below when there is no room
// above, and slid sideways so it stays `margin` inside the screen. `tailX` is
// where on the bubble's own width its tail points down (or up) at him.
export function placeBubble(dash, bubble, view, { gap = 20, margin = 8, top = 0 } = {}) {
  const centre = dash.x + dash.w / 2
  const below = dash.y - gap - bubble.h < top + margin
  const left = Math.min(Math.max(centre - bubble.w / 2, margin), Math.max(margin, view.w - bubble.w - margin))
  const y = below ? dash.y + dash.h + gap : dash.y - gap - bubble.h
  const tailX = Math.min(Math.max(centre - left, 14), Math.max(14, bubble.w - 14))
  return { x: left, y, below, tailX }
}

// He falls asleep once nobody has touched the page (moved the pointer,
// scrolled, typed, tapped) for SLEEP_AFTER_MS, and wakes when someone does.
export const SLEEP_AFTER_MS = 30 * 1000
export function dozesOff(quietMs) {
  return quietMs >= SLEEP_AFTER_MS
}

// How long he stands between walks, in milliseconds.
export const idleFor = (roll) => between(2000, 5000, roll)

// What he does when a walk is over: he stands, sits down, plays, or jumps for
// the fun of it, about as often each.
export function pickRest(roll = Math.random) {
  const at = roll()
  if (at < 0.28) return 'stand'
  if (at < 0.56) return 'sit'
  if (at < 0.8) return 'play'
  return 'jump'
}

// The three moves, as poses of the sheet's rows and how long each shows, in
// seconds: getting into it, what goes round while he is at it, and getting out.
const DOWN = [['sit', 0, 0.2], ['sit', 1, 0.2]]
const UP = [['sit', 1, 0.2], ['sit', 0, 0.25]]
const MOVES = {
  sit: { in: DOWN, round: [['sit', 2, 1.6], ['sit', 3, 0.8]], out: UP },
  play: { in: DOWN, round: [['play', 0, 0.3], ['play', 1, 0.35], ['play', 2, 0.35], ['play', 3, 0.35]], out: UP },
  // Crouched, off the ground, in the air, landed.
  jump: { in: [['jump', 0, 0.22], ['jump', 1, 0.14], ['jump', 2, 0.28], ['jump', 3, 0.22]], round: [], out: [] },
}
const lasts = (list) => list.reduce((sum, [, , s]) => sum + s, 0)
const AIR = { from: 0.22, to: 0.22 + 0.14 + 0.28 }

// How long he keeps at it, in seconds, between getting into it and out.
export function moveFor(move, roll = Math.random) {
  if (move === 'sit') return between(4, 9, roll)
  if (move === 'play') return lasts(MOVES.play.round) * (2 + Math.floor(roll() * 2))
  return 0
}

// The pose of a move `t` seconds into it, when he keeps at it for `stay`.
// `round`: he is at it, so it can be drawn out. `air`: how far through the
// leap he is (0 to 1) and `rise` how high (0 to 1). `done`: it is over.
export function movePose(move, t, stay) {
  const { in: into, round, out } = MOVES[move]
  const start = lasts(into)
  const end = start + stay
  const pick = (list, at) => {
    let left = at
    for (const pose of list) {
      if (left < pose[2]) return pose
      left -= pose[2]
    }
    return list[list.length - 1]
  }
  let pose
  if (t < start || !round.length) pose = pick(into, t)
  else if (t < end) pose = pick(round, (t - start) % lasts(round))
  else pose = pick(out, t - end)
  const air = move === 'jump' ? Math.min(1, Math.max(0, (t - AIR.from) / (AIR.to - AIR.from))) : 0
  return {
    row: pose[0],
    col: pose[1],
    round: round.length > 0 && t >= start && t < end,
    air,
    rise: 4 * air * (1 - air),
    done: t >= end + lasts(out),
  }
}

// While the page scrolls he runs on the spot, the page going by under him:
// how many poses a second his legs go through for a scroll of `speed` CSS
// pixels a second, so that a full stride (`poses` poses) covers STRIDE drawn
// pixels of page. Kept between a trot and a blur.
const STRIDE = 28
export function runRate(speed, scale, poses = 4) {
  const rate = (Math.abs(speed) / (STRIDE * scale)) * poses
  return Math.min(4 * poses, Math.max(1.5 * poses, rate))
}

// The size he is drawn at: one drawn pixel to `want` CSS pixels, nudged so it
// is a whole number of the screen's own pixels and stays sharp.
export function crispScale(want, dpr = 1) {
  const ratio = dpr > 0 ? dpr : 1
  return Math.max(1, Math.round(want * ratio)) / ratio
}

// --- Playing in the snow ----------------------------------------------------
// Under the winter theme he plays in the bank below the Christmas tree: he runs
// through it, leaps and dives in, rolls over and over, and shakes it off. He has
// no drawings for that, so these are his walking, sleeping and standing ones, put
// to it. Where his lowest pixel is in each, and how deep he is in the snow:
const IN_SNOW = {
  run: { row: 'walkRight', foot: 57, sink: 6 },
  leap: { row: 'walkUpRight', foot: 61, sink: 0 },
  roll: { row: 'sleep', foot: 55, sink: 4 },
  shake: { row: 'idle', foot: 60, sink: 5 },
}
const GAMES = [
  ['run', 'leap', 'roll', 'shake'],
  ['run', 'leap', 'run', 'leap', 'shake'],
  ['roll', 'run', 'leap', 'shake'],
]
// Drawn pixels: how fast he goes, how far a leap and one roll over take him, and
// how high he leaps.
const SNOW_SPEED = { run: 120, roll: 95 }
const LEAP_FAR = 62
const ROUND = 110
const LEAP_S = 0.72
const SHAKE_S = 1.1
export const LEAP_HIGH = 30

// A game from `x`, between `min` and `max` (his left edge, CSS pixels), `s` of
// them to a drawn one: what he does, in turn. He turns round where he would run
// out of snow.
export function snowGame({ x, min, max, s, roll = Math.random }) {
  let at = Math.min(Math.max(x, min), Math.max(min, max))
  let way = max - at >= at - min ? 1 : -1
  return GAMES[Math.floor(roll() * GAMES.length) % GAMES.length].map((act) => {
    if (act === 'shake') return { act, from: at, to: at, way, secs: SHAKE_S }
    const rounds = 1 + Math.floor(roll() * 2)
    const want = (act === 'leap' ? LEAP_FAR : act === 'roll' ? ROUND * rounds : between(80, 220, roll)) * s
    const room = () => Math.max(0, way > 0 ? max - at : at - min)
    if (room() < want) {
      const here = room()
      way = -way
      if (room() < here) way = -way
    }
    const far = Math.min(want, room())
    const from = at
    at += way * far
    const secs = act === 'leap' ? LEAP_S : Math.max(0.5, far / (SNOW_SPEED[act] * s))
    return { act, from, to: at, way, secs, rounds }
  })
}

// Where he is in it after `t` seconds. `foot` and `sink` as above; `rise` is how
// high in the leap (0 to 1), `turn` how far round he has rolled, in degrees.
export function snowPose(game, t) {
  let left = t
  let i = 0
  while (i < game.length - 1 && left >= game[i].secs) left -= game[i++].secs
  const { act, from, to, way, secs, rounds } = game[i]
  const k = Math.min(1, left / secs)
  const pose = { i, act, way, x: from + (to - from) * k, rise: 0, turn: 0, col: 0, flip: way < 0, ...IN_SNOW[act], done: left >= secs }
  if (act === 'run') pose.col = Math.floor(left * 24) % 8
  if (act === 'leap') {
    pose.rise = 4 * k * (1 - k)
    if (k > 0.5) pose.row = 'walkDownRight'
  }
  if (act === 'roll') {
    pose.col = 2 // the sleeping pose with nothing drawn over his head
    pose.turn = Math.round(k * 8 * rounds) * 45
  }
  if (act === 'shake') {
    pose.flip = false
    pose.x += Math.floor(left * 22) % 2 ? 1 : -1
  }
  return pose
}
