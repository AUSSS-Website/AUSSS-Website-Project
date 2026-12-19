import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../lib/motion.js'
import { useTheme } from '../../lib/theme.js'
import { arrive, ground } from './drift.js'

// The snow: one fixed canvas at the very bottom of the page's stacking context
// (Layout's root), so it falls behind cards, text and buttons. Text has no fill
// behind it, so a bright flake would still show between its letters: each flake
// fades as it nears a line of text and comes back on the other side.
//
// Five depths, as a camera would see them: a dust of pinpoints, small
// soft flakes, then real six-armed crystals that turn as they fall, larger
// ones nearer, and a few big discs out of focus. Each depth falls, sways and
// answers the wind at its own rate, and the whole field shifts a little
// against a mouse, nearer layers more than far ones, which is what gives it
// depth. It belongs to the screen and not to the page: scrolling does not move
// it, and it falls all the way down wherever the page is. When the theme comes
// on the first flakes drift in from above and the rest follow over some ten
// seconds. It stops while the tab is hidden, draws one still frame for a reader
// who asked for less motion, and thins out on a phone.
//
// Flakes that pass the snowbank under the tree (SnowDrift.jsx) add to it.
//
// White snow does not show on the light theme's near-white page. There each
// flake is white with a cool blue edge and shadow, so it reads as snow and
// not as grey dots.

// kind: 0 pinpoint, 1 soft dot, 2 crystal, 3 disc out of focus
const LAYERS = [
  { n: 150, kind: 0, r: [1, 2.1], vy: [8, 16], sway: 3, a: [0.7, 1], depth: 0.15 },
  { n: 95, kind: 1, r: [2.4, 4.4], vy: [16, 28], sway: 9, a: [0.7, 1], depth: 0.3 },
  { n: 48, kind: 2, r: [7, 11], vy: [26, 42], sway: 16, a: [0.8, 1], depth: 0.5 },
  { n: 18, kind: 2, r: [12, 17], vy: [42, 60], sway: 22, a: [0.7, 1], depth: 0.75 },
  { n: 12, kind: 3, r: [18, 34], vy: [58, 84], sway: 26, a: [0.2, 0.36], depth: 1 },
]

// The words the snow keeps clear of (the last three are the small labels in
// capitals and the figures that stand over one), how faint a flake gets behind them, and
// how far off (px) it starts to fade.
const WORDS = 'main :is(h1, h2, h3, h4, p, li, dt, dd, blockquote, a, button, .eyebrow, .uppercase, :has(+ .uppercase))'
const BEHIND = 0.1
const FADE = 22
// The words are measured again this often (seconds), or after this much scroll
// (px); those up to REACH px off the screen are measured too, ready for it.
const REMEASURE = 0.6
const REACH = 300

const rnd = (a, b) => a + Math.random() * (b - a)
// How far above the screen the first fall starts (px): past the largest flake.
const FROM_ABOVE = 80

// Each kind of flake is drawn once, large, and stamped many times.
function stamps(dark) {
  const S = 128
  const core = dark ? '255,255,255' : '255,255,255'
  const edge = dark ? '200,225,255' : '118,158,196'
  const make = (paint) => {
    const c = document.createElement('canvas')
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

export default function SnowCanvas() {
  const ref = useRef(null)
  const theme = useTheme()
  // The fall from the top happens once, not again when the theme of the page
  // (light or dark) changes and the flakes are redrawn.
  const arrived = useRef(false)

  useEffect(() => {
    const canvas = ref.current
    const g = canvas.getContext('2d')
    const art = stamps(theme === 'dark')
    let w = 0
    let h = 0
    let flakes = []
    let raf = 0
    let last = 0
    let wind = 0
    let windAim = 0
    // Where the pointer is, from -1 to 1 across the screen, eased.
    let lookX = 0
    let lookY = 0
    let aimX = 0
    let aimY = 0
    // The first fall only: every flake starts above the screen.
    let fromAbove = !arrived.current && !prefersReducedMotion()

    const seed = () => {
      const thin = w < 768 ? 0.5 : w < 1280 ? 0.8 : 1
      flakes = []
      LAYERS.forEach((L) => {
        const n = Math.max(4, Math.round(L.n * thin))
        for (let i = 0; i < n; i++) {
          const set = art[L.kind]
          flakes.push({
            L,
            img: set[i % set.length],
            x: rnd(0, w),
            y: rnd(0, h) - (fromAbove ? h + FROM_ABOVE : 0),
            // How far it still has to come down to its place, and how fast.
            owed: fromAbove ? h + FROM_ABOVE : 0,
            hurry: rnd(55, 90),
            shows: null, // how much of it shows now (see clear)
            r: rnd(...L.r),
            vy: rnd(...L.vy),
            a: rnd(...L.a),
            sway: rnd(0.4, 1) * L.sway,
            phase: rnd(0, Math.PI * 2),
            rate: rnd(0.3, 0.9),
            turn: rnd(0, Math.PI * 2),
            spin: rnd(-0.5, 0.5),
          })
        }
      })
      fromAbove = false
    }

    // Where the words are, in the page's own coordinates.
    let words = []
    let measuredAt = 0
    let sinceMeasured = Infinity
    const measure = (scrollY) => {
      sinceMeasured = 0
      measuredAt = scrollY
      words = []
      const range = document.createRange()
      document.querySelectorAll(WORDS).forEach((el) => {
        const box = el.getBoundingClientRect()
        if (box.width < 2 || box.bottom < -REACH || box.top > h + REACH) return
        // The words themselves, not the full width of their block.
        range.selectNodeContents(el)
        const r = range.getBoundingClientRect()
        if (r.width < 2) return
        words.push({ left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY })
      })
    }
    // How much of a flake shows: all of it in the open, very little behind words.
    const clear = (x, y, r) => {
      let near = FADE
      for (const b of words) {
        const dx = Math.max(b.left - x, x - b.right, 0)
        const dy = Math.max(b.top - y, y - b.bottom, 0)
        if (dx - r >= near || dy - r >= near) continue
        near = Math.min(near, Math.max(0, Math.hypot(dx, dy) - r))
        if (near === 0) break
      }
      return BEHIND + (1 - BEHIND) * (near / FADE)
    }

    // Where the bank's foot is on the screen, or Infinity on a page without one.
    const groundAt = () => (ground.now ? ground.now.el.getBoundingClientRect().bottom : Infinity)
    let scrollWas = window.scrollY

    function draw(dt) {
      const scrollY = window.scrollY
      const floor = groundAt()
      // Flakes land while the page is still: as it scrolls the bank sweeps past
      // them.
      const lands = dt > 0 && scrollY === scrollWas && floor < h + 100 && floor > 0
      scrollWas = scrollY
      sinceMeasured += dt
      // A still frame stays put while the page scrolls over it, so there are no
      // words to keep clear of: all of it is drawn faint instead.
      const still = prefersReducedMotion()
      if (!still && (sinceMeasured > REMEASURE || Math.abs(scrollY - measuredAt) > REACH / 2)) measure(scrollY)
      g.clearRect(0, 0, w, h)
      wind += (windAim - wind) * Math.min(1, dt * 1.5)
      windAim *= Math.max(0, 1 - dt * 0.8)
      lookX += (aimX - lookX) * Math.min(1, dt * 3)
      lookY += (aimY - lookY) * Math.min(1, dt * 3)
      for (const f of flakes) {
        const d = f.L.depth
        f.phase += f.rate * dt
        f.turn += f.spin * dt
        const extra = arrive(f.owed, dt, f.hurry)
        f.owed -= extra
        f.y += f.vy * dt + extra
        f.x += (Math.cos(f.phase) * f.sway * 0.5 + wind * (0.3 + d)) * dt
        const pad = f.r + 40
        if (f.y - pad > h) {
          f.y = -pad
          f.x = rnd(0, w)
        }
        if (f.x < -pad) f.x = w + pad
        else if (f.x > w + pad) f.x = -pad
        // Nearer flakes slide further against the pointer than far ones.
        const x = f.x - lookX * d * 26
        const y = f.y - lookY * d * 14
        if (y < -pad) continue
        if (floor !== Infinity) {
          const low = y >= floor - ground.now.top(x)
          if (lands && low && f.low === false && f.L.kind !== 3) ground.now.land(x, f.r)
          f.low = low
        }
        // It fades and comes back gently, also when a scroll brings words to it.
        const shows = still ? 0.45 : clear(x, y + scrollY, f.r)
        f.shows = f.shows === null || !dt ? shows : f.shows + (shows - f.shows) * Math.min(1, dt * 7)
        g.globalAlpha = f.a * f.shows
        if (f.L.kind === 2) {
          g.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr)
          g.rotate(f.turn)
          g.drawImage(f.img, -f.r, -f.r, f.r * 2, f.r * 2)
          g.setTransform(dpr, 0, 0, dpr, 0, 0)
        } else {
          g.drawImage(f.img, x - f.r, y - f.r, f.r * 2, f.r * 2)
        }
      }
      g.globalAlpha = 1
    }

    let dpr = 1
    // The canvas is as tall as the screen with a phone's address bar away
    // (holiday.css), so the bar sliding in and out on a scroll changes nothing
    // here. Only a new width scatters the snow afresh.
    const size = () => {
      const was = `${w} ${h} ${dpr}`
      const sameWidth = w === canvas.clientWidth && flakes.length > 0
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      if (flakes.length && was === `${w} ${h} ${dpr}`) return
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (!sameWidth) seed()
      sinceMeasured = Infinity
      draw(0)
    }

    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      arrived.current = true
      draw(dt)
      raf = requestAnimationFrame(frame)
    }
    const start = () => {
      if (raf || prefersReducedMotion()) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const stop = () => {
      cancelAnimationFrame(raf)
      raf = 0
    }
    const sync = () => (document.hidden ? stop() : start())

    // The pointer's sideways travel leans the snow that way for a moment, and
    // where it rests shifts the layers against each other. A finger does not: it
    // is there to scroll.
    let px = null
    const onMove = (e) => {
      if (e.pointerType === 'touch') return
      if (px !== null) windAim = Math.max(-30, Math.min(30, windAim + (e.clientX - px) * 0.25))
      px = e.clientX
      aimX = (e.clientX / w) * 2 - 1
      aimY = (e.clientY / h) * 2 - 1
    }

    size()
    sync()
    window.addEventListener('resize', size)
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('visibilitychange', sync)
    return () => {
      stop()
      window.removeEventListener('resize', size)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [theme])

  return <canvas ref={ref} className="hol-snow hol-piece" aria-hidden="true" />
}
