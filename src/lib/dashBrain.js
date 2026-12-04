// What Dash does and where he goes, with no DOM in here: the component
// (src/components/Dash.jsx) measures the page and plays what these functions
// hand back, and the tests (dashBrain.test.js) check them with a fixed dice.

// Between two numbers, by a dice roll in [0, 1).
export const between = (min, max, roll = Math.random) => min + (max - min) * roll()

// Which row of the sheet a walk plays: the axis he moves along most decides.
// There is no row for walking left: it is the walk to the right, mirrored.
export function rowFor(dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy)) return { row: 'walkRight', flip: dx < 0 }
  return { row: dy > 0 ? 'walkDown' : 'walkUp', flip: false }
}

// Where he walks to next: a spot inside `bounds` (the furthest his top-left
// corner may go each way) a fair distance from where he is. `blocked(x, y)`
// says how much of a stretch of the way there, or of the spot itself, lies on
// something the reader clicks (0 for none): a clear spot on a clear way is
// taken at once, and failing that the least blocked of the tries.
export function pickWaypoint({ from, bounds, size, blocked = () => 0, roll = Math.random, tries = 24 }) {
  const { minX, maxX, minY, maxY } = bounds
  const spanX = Math.max(0, maxX - minX)
  const spanY = Math.max(0, maxY - minY)
  const least = Math.min(Math.max(size.w, size.h) * 1.5, Math.hypot(spanX, spanY) / 3)
  let best = null
  for (let i = 0; i < tries; i++) {
    const to = { x: minX + roll() * spanX, y: minY + roll() * spanY }
    const far = Math.hypot(to.x - from.x, to.y - from.y)
    if (far < least && i < tries - 1) continue
    const score = blocked(to, from)
    if (score === 0) return to
    if (!best || score < best.score) best = { ...to, score }
  }
  return best ? { x: best.x, y: best.y } : { x: minX, y: minY }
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
export function placeBubble(dash, bubble, view, { gap = 16, margin = 8, top = 0 } = {}) {
  const centre = dash.x + dash.w / 2
  const below = dash.y - gap - bubble.h < top + margin
  const left = Math.min(Math.max(centre - bubble.w / 2, margin), Math.max(margin, view.w - bubble.w - margin))
  const y = below ? dash.y + dash.h + gap : dash.y - gap - bubble.h
  const tailX = Math.min(Math.max(centre - left, 14), Math.max(14, bubble.w - 14))
  return { x: left, y, below, tailX }
}

// After standing a while he sometimes lies down for a nap.
export function napsNext(roll = Math.random) {
  return roll() < 0.22
}

// How long he stands, and how long a nap lasts, in milliseconds.
export const idleFor = (roll) => between(2000, 5000, roll)
export const napFor = (roll) => between(8000, 15000, roll)

// One pawprint: where it goes, `along` the way he is heading (a unit vector)
// and `side` of his path (1 or -1, taking turns), and which way it points.
export function pawAt(centre, heading, side, spread) {
  const angle = Math.atan2(heading.y, heading.x)
  return {
    x: centre.x - heading.y * side * spread,
    y: centre.y + heading.x * side * spread,
    deg: (angle * 180) / Math.PI + 90,
  }
}

// The size he is drawn at: one drawn pixel to `want` CSS pixels, nudged so it
// is a whole number of the screen's own pixels and stays sharp.
export function crispScale(want, dpr = 1) {
  const ratio = dpr > 0 ? dpr : 1
  return Math.max(1, Math.round(want * ratio)) / ratio
}
