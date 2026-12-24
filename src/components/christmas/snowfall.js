import { arrive } from './drift.js'

// The falling snow itself, with nothing of the page in here: it runs in a worker
// (snow.worker.js), so that however busy the page is the flakes fall evenly and
// cost it nothing, or on the page where a browser cannot do that.
//
// Every flake starts at the very top of the page and falls at its own speed until
// it lands on the bank under the tree (SnowDrift.jsx) or, on a page without one,
// passes the foot of the canvas and is gone behind the footer. Five depths, as a camera
// would see them: a dust of pinpoints, small soft flakes, then real six-armed
// crystals that turn as they fall, larger ones nearer, and a few big discs out of
// focus. Each depth falls and sways at its own rate.
//
// White snow does not show on the light theme's near-white page. There each
// flake is white with a cool blue edge and shadow, so it reads as snow and
// not as grey dots.

// kind: 0 pinpoint, 1 soft dot, 2 crystal, 3 disc out of focus
const LAYERS = [
  { n: 150, kind: 0, r: [1, 2.1], vy: [16, 40], sway: 3, a: [0.7, 1] },
  { n: 95, kind: 1, r: [2.4, 4.4], vy: [24, 58], sway: 9, a: [0.7, 1] },
  { n: 48, kind: 2, r: [7, 11], vy: [36, 80], sway: 16, a: [0.8, 1] },
  { n: 18, kind: 2, r: [12, 17], vy: [55, 105], sway: 22, a: [0.7, 1] },
  { n: 12, kind: 3, r: [18, 34], vy: [75, 130], sway: 26, a: [0.2, 0.36] },
]

// White crystals on the dark page are as bright as its text, so they are held
// back there, and more so on the pages that are mostly there to be read.
const DIM_ON_DARK = 0.6
const DIM_ON_DARK_READING = 0.35

const rnd = (a, b) => a + Math.random() * (b - a)
// How far above the page the first fall starts (px): past the largest flake.
const FROM_ABOVE = 80

// Each kind of flake is drawn once, large, and stamped many times.
function stamps(dark) {
  const S = 128
  const core = dark ? '255,255,255' : '255,255,255'
  const edge = dark ? '200,225,255' : '118,158,196'
  const make = (paint) => {
    const c = typeof document === 'undefined' ? new OffscreenCanvas(S, S) : document.createElement('canvas')
    c.width = c.height = S
    const g = c.getContext('2d')
    g.translate(S / 2, S / 2)
    paint(g)
    return c
  }
  const disc = (stops) => (g) => {
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, S / 2)
    stops.forEach(([at, colour]) => grad.addColorStop(at, colour))
    g.fillStyle = grad
    g.fillRect(-S / 2, -S / 2, S, S)
  }
  const crystal = (variant) => (g) => {
    const arm = () => {
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(0, -50)
      const twigs = variant === 0 ? [[-18, 13], [-32, 15], [-44, 8]] : [[-14, 9], [-28, 17], [-40, 11]]
      for (const [y, l] of twigs) {
        g.moveTo(0, y)
        g.lineTo(-l, y - l * 0.8)
        g.moveTo(0, y)
        g.lineTo(l, y - l * 0.8)
      }
      g.stroke()
    }
    const pass = (colour, width, blur) => {
      g.strokeStyle = colour
      g.lineWidth = width
      g.lineCap = 'round'
      g.shadowColor = `rgba(${edge},${dark ? 0.9 : 1})`
      g.shadowBlur = blur
      for (let i = 0; i < 6; i++) {
        g.save()
        g.rotate((i * Math.PI) / 3)
        arm()
        g.restore()
      }
    }
    // On the light page a blue under-stroke gives the white crystal its edge.
    if (!dark) pass(`rgba(${edge},0.95)`, 8, 4)
    pass(`rgba(${core},1)`, dark ? 5 : 4.5, dark ? 10 : 0)
    if (variant === 1) {
      g.shadowBlur = 0
      g.fillStyle = `rgba(${core},1)`
      g.beginPath()
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3
        g.lineTo(Math.sin(a) * 10, -Math.cos(a) * 10)
      }
      g.fill()
    }
  }
  return [
    [make(disc(dark ? [[0, `rgba(${core},1)`], [0.5, `rgba(${core},0.9)`], [1, `rgba(${core},0)`]] : [[0, `rgba(${edge},1)`], [0.55, `rgba(${edge},0.95)`], [1, `rgba(${edge},0)`]]))],
    [make(disc(dark ? [[0, `rgba(${core},1)`], [0.3, `rgba(${core},0.85)`], [1, `rgba(${core},0)`]] : [[0, `rgba(${edge},1)`], [0.4, `rgba(${edge},0.85)`], [1, `rgba(${edge},0)`]]))],
    [make(crystal(0)), make(crystal(1))],
    [make(disc(dark ? [[0, `rgba(${core},0.9)`], [0.55, `rgba(${core},0.8)`], [0.8, `rgba(${core},0.35)`], [1, `rgba(${core},0)`]] : [[0, `rgba(${edge},0.6)`], [0.6, `rgba(${edge},0.55)`], [0.82, `rgba(${edge},0.25)`], [1, `rgba(${edge},0)`]]))],
  ]
}

// Landings are told to the page this often, in seconds.
const TELL_EVERY = 0.2

const nextFrame = globalThis.requestAnimationFrame?.bind(globalThis) ?? ((f) => setTimeout(() => f(performance.now()), 16))

// Returns the function that takes the page's messages:
//   { canvas, dark, still, fromAbove, reading }  once, to begin
//   { size: [w, h, dpr] }   h is from the top of the page to where the snow ends
//   { bank, scale }         its column heights, `scale` CSS pixels each way; sent
//                           before the size, and never where there is no bank
//   { run }
// and answers with { begun } once the first fall is under way, and { landed }.
export function snowfall(reply) {
  let canvas, g, art, dark, still, fromAbove, reading
  let w = 0
  let h = 0
  let dpr = 1
  let flakes = []
  let bank = null
  let scale = 1
  let running = false
  let waiting = false
  let last = null
  let fallen = 0
  let landed = []
  let toldAt = 0

  // Snow for the whole fall, or, where the page has only grown longer or shorter
  // than `from`, for the new part alone: what is already falling is left to fall.
  const seed = (from = 0) => {
    // A long fall is thinned past this many screens. The pages without a bank
    // are the longest ones.
    const most = bank ? 3.5 : 6
    const thin = (w < 768 ? 0.5 : w < 1280 ? 0.8 : 1) * Math.min(most, h / 900)
    flakes = from ? flakes.filter((f) => f.y < h) : []
    LAYERS.forEach((L) => {
      const n = Math.round(L.n * thin) - flakes.filter((f) => f.L === L).length
      for (let i = 0; i < n; i++) {
        const set = art[L.kind]
        flakes.push({
          L,
          img: set[i % set.length],
          x: rnd(0, w),
          y: rnd(from < h ? from : 0, h) - (fromAbove ? h + FROM_ABOVE : 0),
          // How far it still has to come down to its place, and how fast.
          owed: fromAbove ? h + FROM_ABOVE : 0,
          hurry: rnd(90, 150),
          landed: false,
          r: rnd(...L.r),
          vy: rnd(...L.vy),
          a: rnd(...L.a) * (dark && L.kind === 2 ? (reading ? DIM_ON_DARK_READING : DIM_ON_DARK) : 1),
          sway: rnd(0.4, 1) * L.sway,
          phase: rnd(0, Math.PI * 2),
          rate: rnd(0.3, 0.9),
          turn: rnd(0, Math.PI * 2),
          spin: rnd(-0.5, 0.5),
        })
      }
    })
  }

  const top = (x) => (bank?.[Math.floor(x / scale)] ?? 0) * scale

  function draw(dt) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, w, h)
    for (const f of flakes) {
      f.phase += f.rate * dt
      f.turn += f.spin * dt
      const extra = arrive(f.owed, dt, f.hurry)
      f.owed -= extra
      f.y += f.vy * dt + extra
      f.x += Math.cos(f.phase) * f.sway * 0.5 * dt
      const pad = f.r + 40
      if (f.x < -pad) f.x = w + pad
      else if (f.x > w + pad) f.x = -pad
      // Onto the bank: it adds to it as it touches, sinks in, and the next one
      // starts at the top of the page.
      const snow = h - top(f.x)
      if (!f.landed && f.y >= snow) {
        f.landed = true
        if (bank && dt > 0 && f.L.kind !== 3) landed.push(f.x, f.r)
      }
      if (f.y - f.r > snow) {
        f.y = -f.r
        f.x = rnd(0, w)
        f.landed = false
        continue
      }
      if (f.y < -f.r) continue
      // What is out of focus is too large to sink: it thins out on the way.
      const out = f.L.kind === 3 ? Math.max(0, Math.min(1, (snow - f.y) / 120)) : 1
      g.globalAlpha = f.a * out * (still ? 0.45 : 1) // a still frame is drawn faint
      if (f.L.kind === 2) {
        g.setTransform(dpr, 0, 0, dpr, f.x * dpr, f.y * dpr)
        g.rotate(f.turn)
        g.drawImage(f.img, -f.r, -f.r, f.r * 2, f.r * 2)
        g.setTransform(dpr, 0, 0, dpr, 0, 0)
      } else {
        g.drawImage(f.img, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2)
      }
    }
    g.globalAlpha = 1
  }

  function frame(now) {
    waiting = false
    if (!running) return
    const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05)
    last = now
    if (h) {
      draw(dt)
      // A page just opened may still change its height, which scatters the snow
      // again: the first fall counts as begun after a moment.
      fallen += dt
      if (fromAbove && fallen > 3) {
        fromAbove = false
        reply({ begun: true })
      }
      if (landed.length && fallen - toldAt > TELL_EVERY) {
        toldAt = fallen
        reply({ landed })
        landed = []
      }
    }
    waiting = true
    nextFrame(frame)
  }

  return (msg) => {
    if (msg.canvas) {
      ;({ canvas, dark, still, fromAbove, reading } = msg)
      g = canvas.getContext('2d')
      art = stamps(dark)
    }
    if (msg.bank) ({ bank, scale } = msg)
    if (msg.size) {
      const was = { w, h }
      ;[w, h, dpr] = msg.size
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      // Only a new width scatters the snow afresh.
      if (was.w !== w) seed()
      else if (Math.abs(was.h - h) > was.h * 0.02) seed(was.h)
      draw(0)
    }
    if ('run' in msg) {
      running = msg.run
      last = null
      if (running && !waiting) {
        waiting = true
        nextFrame(frame)
      }
    }
  }
}
