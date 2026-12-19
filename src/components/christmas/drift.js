// The snowbank's sums, with no DOM in here: a heap as a list of column heights,
// in drawn pixels, that flakes land on and roll down until they lie still.

// How high each column may get: long low mounds, so a bank that has had all the
// snow it can take still has a shape. Never steeper than the snow lies.
export function mounds(cols, high, roll = Math.random) {
  const a = roll() * 6.28
  const b = roll() * 6.28
  const c = roll() * 6.28
  return Array.from({ length: cols }, (_, x) => {
    const wave = 0.5 * Math.sin(x / 61 + a) + 0.3 * Math.sin(x / 27 + b) + 0.2 * Math.sin(x / 113 + c)
    return Math.round(high * (0.68 + 0.32 * wave))
  })
}

// The bank as it is found: some snow has fallen already.
export const bank = (caps, share = 0.4) => caps.map((cap) => Math.round(cap * share))

// One pixel of snow comes down on column `x`: it rolls to the lower side for as
// long as that is more than a step down, then stays if there is room. Returns
// whether the bank grew.
export function settle(heights, caps, x, roll = Math.random) {
  let at = Math.max(0, Math.min(heights.length - 1, Math.round(x)))
  for (let i = 0; i < 60; i++) {
    const left = at > 0 ? heights[at - 1] : Infinity
    const right = at < heights.length - 1 ? heights[at + 1] : Infinity
    const low = Math.min(left, right)
    if (heights[at] - low < 1) break
    at += left === right ? (roll() < 0.5 ? -1 : 1) : left < right ? -1 : 1
  }
  if (heights[at] >= caps[at]) return false
  heights[at] += 1
  return true
}

// A flake `r` drawn pixels wide either side of its middle lands. It brings more
// snow than its size, so that the bank can be seen to grow: it is full after two
// minutes or so of watching.
export function land(heights, caps, x, r, roll = Math.random) {
  let grew = false
  const bits = Math.max(1, Math.round(r * 5))
  for (let i = 0; i < bits; i++) grew = settle(heights, caps, x + (roll() * 2 - 1) * r, roll) || grew
  return grew
}

// The first fall: how far a flake comes down in `dt` seconds on top of its own
// speed, with `owed` px still to go. It goes at `hurry` px a second and slows
// over the last stretch, so it never stops short or jumps.
export function arrive(owed, dt, hurry) {
  if (owed <= 0) return 0
  return Math.min(owed, Math.min(hurry, 5 + owed * 0.5) * dt)
}

// The bank on the page now, or null: SnowDrift.jsx puts it here. SnowCanvas.jsx
// drops its flakes on it, and Dash plays in it. All in CSS pixels, x from the
// bank's left edge and heights from the ground.
//   el          its box, whose bottom edge is the ground
//   top(x)      how high the snow lies
//   land(list)  flakes have come down: [x, r, x, r, ...]
//   shape()     { heights, scale, version }, for the flakes to land on
//   plough(x, r, push, up)  something goes through the top of it, throwing snow
//   puff(x, y, n)           n bits of snow in the air, from nowhere
//   touchedAt, touchedX  when the reader last played with it, and where on the screen
export const ground = { now: null }

// --- Playing in it ---------------------------------------------------------

// Something round goes through the snow, its middle at (x, y) and `r` across
// either side: whatever it touches comes away. Returns how many pixels did.
// Never down to the bare ground.
export function dig(heights, x, y, r, bare = 2) {
  let out = 0
  for (let i = Math.max(0, Math.ceil(x - r)); i <= Math.min(heights.length - 1, x + r); i++) {
    const half = Math.sqrt(r * r - (i - x) ** 2)
    const low = Math.max(bare, Math.round(y - half))
    if (heights[i] <= low) continue
    out += heights[i] - low
    heights[i] = low
  }
  return out
}

// Walls steeper than `steep` a column give way, a pixel at a time, until they
// lie like snow. None is lost. Returns whether any moved.
export function slump(heights, steep = 2) {
  let moved = false
  for (let i = 1; i < heights.length; i++) {
    const d = heights[i] - heights[i - 1]
    if (Math.abs(d) <= steep) continue
    heights[i] -= Math.sign(d)
    heights[i - 1] += Math.sign(d)
    moved = true
  }
  return moved
}
