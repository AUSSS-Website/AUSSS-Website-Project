// The tree's drawing, worked out once: eight tiers of drooping boughs, each a
// ragged tuft with needles brushed along it, and a string of lights slung
// across every tier. Nothing here is random at run time: a seeded generator
// gives the same tree on every visit.

function seeded(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const CX = 200
const TIERS = 8
const f = (n) => n.toFixed(1)

function build() {
  const rand = seeded(1971)
  const jit = (k) => (rand() - 0.5) * 2 * k
  const tiers = []
  const lights = []

  for (let t = 0; t < TIERS; t++) {
    const y = 98 + t * 49
    const half = 30 + t * 21
    const count = 5 + t * 2
    const tufts = []
    let needles = ''
    let glints = ''

    for (let k = 0; k < count; k++) {
      const u = count === 1 ? 0 : (k / (count - 1)) * 2 - 1
      const bx = CX + u * half * 0.22
      const by = y - 30
      const tx = CX + u * half + jit(5)
      const ty = y + 26 + (1 - Math.abs(u)) * 20 + jit(5)
      const dx = tx - bx
      const dy = ty - by
      const len = Math.hypot(dx, dy)
      const nx = -dy / len
      const ny = dx / len
      const width = 13 + t * 1.3 + jit(2)
      // The spine arches a little before it droops to its tip.
      const at = (s) => [bx + dx * s, by + dy * s - Math.sin(s * Math.PI) * 5]
      const left = []
      const right = []
      const steps = 9
      for (let i = 0; i <= steps; i++) {
        const s = i / steps
        const [px, py] = at(s)
        const w = width * Math.sin(Math.PI * Math.pow(s, 0.62)) * (i % 2 ? 1 : 0.7) + (i === steps ? 0 : 1.5)
        left.push([px + nx * w + jit(1.2), py + ny * w + jit(1.2)])
        right.push([px - nx * w + jit(1.2), py - ny * w + jit(1.2)])
      }
      const pts = [...left, ...right.reverse()]
      tufts.push({
        d: `M${pts.map(([px, py]) => `${f(px)} ${f(py)}`).join('L')}Z`,
        tone: Math.floor(rand() * 3),
        order: Math.abs(u),
      })
      // Needles, brushed outward and towards the tip on both sides.
      const dir = Math.atan2(dy, dx)
      for (let s = 0.14; s <= 1.02; s += 0.075) {
        const [px, py] = at(Math.min(s, 1))
        for (const side of [-1, 1]) {
          const a = dir + side * (0.5 + rand() * 0.35)
          const l = 7 + rand() * 6
          const off = side * width * 0.35 * Math.sin(Math.PI * Math.min(s, 1))
          const sx = px + nx * off
          const sy = py + ny * off
          const seg = `M${f(sx)} ${f(sy)}L${f(sx + Math.cos(a) * l)} ${f(sy + Math.sin(a) * l)}`
          if (rand() < 0.3) glints += seg
          else needles += seg
        }
      }
    }
    // Outer boughs first, the middle ones over them.
    tufts.sort((a, b) => b.order - a.order)

    // A string of lights across the tier, hanging in a shallow curve.
    let wire = ''
    if (t > 0) {
      const x0 = CX - half * 0.9
      const x1 = CX + half * 0.9
      const y0 = y + 10 + jit(4)
      const y1 = y + 10 + jit(4)
      const dip = 30
      wire = `M${f(x0)} ${f(y0)}Q${CX} ${f((y0 + y1) / 2 + dip)} ${f(x1)} ${f(y1)}`
      const n = 2 + t
      for (let i = 0; i < n; i++) {
        const s = (i + 0.5) / n + jit(0.03)
        const lx = (1 - s) * (1 - s) * x0 + 2 * (1 - s) * s * CX + s * s * x1
        const ly = (1 - s) * (1 - s) * y0 + 2 * (1 - s) * s * ((y0 + y1) / 2 + dip) + s * s * y1
        lights.push({ x: lx, y: ly + 1.5, tier: t, phase: rand() * Math.PI * 2, rate: 0.5 + rand() * 0.9 })
      }
    }
    tiers.push({ tufts, needles, glints, wire })
  }
  return { tiers, lights }
}

export const TREE = build()
