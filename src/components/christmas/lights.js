// The fairy lights' sums, with no DOM in here: how a pixel-art string hangs,
// which of its bulbs are lit, and where things are on their sheet
// (scripts/holiday/pack-lights.mjs). Lengths are in drawn pixels, SCALE CSS
// pixels each.
export const SCALE = 2

// In the sheet's column order. The bulbs have the standing committees' colours;
// navy and white are there for the look of it.
export const COLOURS = ['scoph', 'scora', 'scorp', 'scope', 'score', 'navy', 'scome', 'white']

export const SHEET = {
  w: 288,
  h: 208,
  column: 36,
  bulb: { x: 0, off: 0, on: 27, w: 13, h: 27 },
  halo: { x: 0, y: 54, w: 35, h: 35 },
  small: { x: 14, off: 0, on: 27, w: 6, h: 9 },
  smallHalo: { x: 14, y: 89, w: 17, h: 17 },
  // `night` is the row with the lighter cord, for the dark theme.
  corners: { y: 106, night: 157, w: 59, h: 51, left: 0, right: 60 },
}

const SWAG = 96 // about how wide one swag is drawn
const PEAK = 2 // the row the string is tied at

// The string across `width`: swags side by side, each with bulbs an even way
// along. The first `clear` stay free of bulbs, the string nearly taut, for a
// button under it. `depth` is how far a swag hangs.
export function hang(width, { clear = 0, depth = 14, swag = SWAG, perSwag = 4, top = PEAK } = {}) {
  const free = Math.max(0, width - clear)
  const count = Math.max(1, Math.round(free / swag))
  const ties = Array.from({ length: count + 1 }, (_, i) => clear + Math.round((free * i) / count))
  if (clear) ties.unshift(0)
  const y = new Array(width + 1).fill(top)
  const bulbs = []
  ties.slice(1).forEach((to, i) => {
    const from = ties[i]
    const bare = clear > 0 && i === 0
    const sag = bare ? 2 : depth
    for (let x = from; x <= to; x++) {
      const t = (x - from) / Math.max(1, to - from)
      y[x] = top + Math.round(sag * 4 * t * (1 - t))
    }
    if (bare) return
    for (let k = 0; k < perSwag; k++) {
      const x = Math.round(from + ((to - from) * (k + 0.5)) / perSwag)
      bulbs.push({ x, y: y[x], colour: bulbs.length % COLOURS.length })
    }
  })
  return { y, bulbs }
}

// The string itself, as two SVG paths of whole pixels: the dark cord, three
// pixels thick, and the green strand that shows along it at every twist. Each
// bulb's loop makes a knot on top.
export function cord({ y, bulbs }, width, thick = 1) {
  let dark = ''
  let green = ''
  for (let x = 0; x < width; x++) {
    dark += `M${x} ${y[x] - thick}h1v${thick + 2}h-1z`
    if (x % 5 < 3) green += `M${x} ${y[x] + (x % 5 === 0 ? 1 - thick : 0)}h1v1h-1z`
  }
  for (const b of bulbs) {
    dark += `M${b.x - 1} ${b.y - thick - 1}h3v1h-3z`
    green += `M${b.x} ${b.y - thick}h1v1h-1z`
  }
  return { dark, green }
}

// The show, a step at a time: the drawing's two rows in turn, then a gap
// running along the string, then each colour by itself, then all of them.
export const STEP_MS = 900
const SHOW = [
  [16, (i, step) => i % 2 === step % 2],
  [12, (i, step) => (((i - step) % 4) + 4) % 4 !== 0],
  [8, (i, step) => i % COLOURS.length === step % COLOURS.length],
  [6, () => true],
]
const SHOW_STEPS = SHOW.reduce((sum, [steps]) => sum + steps, 0)
// Every bulb on to begin with.
export const FIRST_STEP = SHOW_STEPS - 4

export function isLit(i, step) {
  let at = step % SHOW_STEPS
  for (const [steps, lit] of SHOW) {
    if (at < steps) return lit(i, at)
    at -= steps
  }
  return true
}

// On a committee's page the bulbs in its colour stay lit throughout.
export function pageColour(pathname) {
  const slug = /^\/committees\/([^/]+)/.exec(pathname)?.[1]
  return slug ? COLOURS.indexOf(slug.toLowerCase()) : -1
}

// The bulb at a point, or -1: `x` and `y` from the string's top left.
export function bulbAt(bulbs, x, y) {
  const { w, h } = SHEET.bulb
  return bulbs.findIndex((b) => Math.abs(x - b.x - 0.5) <= w / 2 && y >= b.y && y <= b.y + h)
}
