import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../lib/motion.js'
import { useTheme } from '../../lib/theme.js'
import { arrive, ground } from './drift.js'

// The snow: it belongs to the page. Every flake starts at the very top of it and
// falls at its own speed, wherever the reader has scrolled to, until it lands on
// the bank under the tree (SnowDrift.jsx) and adds to it. No snow falls past that.
//
// One canvas, from the top of the page to the foot of the bank, at the very bottom
// of the page's stacking context (Layout's root): the snow falls behind cards,
// text and buttons, and the browser scrolls it with the rest. The words keep
// themselves readable, with a halo in the page's colour (holiday.css).
//
// Five depths, as a camera would see them: a dust of pinpoints, small
// soft flakes, then real six-armed crystals that turn as they fall, larger
// ones nearer, and a few big discs out of focus. Each depth falls and sways at its
// own rate, which is what gives it depth; the mouse does nothing to it. It stops
// while nobody can see it, draws one still frame for a reader
// who asked for less motion, and thins out on a phone.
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

// The canvas is as long as the fall, so it is drawn a little coarser where the
// screen is so large and fine that it would grow past this.
const MOST_PIXELS = 9_000_000

// White crystals on the dark page are as bright as its text, so they are held
// back there.
const DIM_ON_DARK = 0.6

const rnd = (a, b) => a + Math.random() * (b - a)
// How far above the page the first fall starts (px): past the largest flake.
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

// `arrived` is a ref the shell keeps: whether the first fall has happened.
export default function SnowCanvas({ arrived }) {
  const ref = useRef(null)
  const theme = useTheme()

  useEffect(() => {
    const canvas = ref.current
    const g = canvas.getContext('2d')
    const art = stamps(theme === 'dark')
    const still = prefersReducedMotion()
    let w = 0
    let h = 0 // from the top of the page to the foot of the bank
    let dpr = 1
    let flakes = []
    let raf = 0
    let last = 0
    let seen = true
    // The first fall only: every flake starts above the page. It counts as begun
    // after a moment, since a page just opened may still change its height, which
    // scatters the snow again.
    let fallen = 0

    const seed = () => {
      const fromAbove = !arrived.current && !still
      const thin = (w < 768 ? 0.5 : w < 1280 ? 0.8 : 1) * Math.min(3.5, h / 900)
      flakes = []
      LAYERS.forEach((L) => {
        const n = Math.round(L.n * thin)
        for (let i = 0; i < n; i++) {
          const set = art[L.kind]
          flakes.push({
            L,
            img: set[i % set.length],
            x: rnd(0, w),
            y: rnd(0, h) - (fromAbove ? h + FROM_ABOVE : 0),
            // How far it still has to come down to its place, and how fast.
            owed: fromAbove ? h + FROM_ABOVE : 0,
            hurry: rnd(90, 150),
            landed: false,
            r: rnd(...L.r),
            vy: rnd(...L.vy),
            a: rnd(...L.a) * (theme === 'dark' && L.kind === 2 ? DIM_ON_DARK : 1),
            sway: rnd(0.4, 1) * L.sway,
            phase: rnd(0, Math.PI * 2),
            rate: rnd(0.3, 0.9),
            turn: rnd(0, Math.PI * 2),
            spin: rnd(-0.5, 0.5),
          })
        }
      })
    }

    function draw(dt) {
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
        const { x } = f
        // Onto the bank: it adds to it as it touches, sinks in, and the next one
        // starts at the top of the page.
        const snow = h - (ground.now?.top(x) ?? 0)
        if (!f.landed && f.y >= snow) {
          f.landed = true
          if (dt > 0 && f.L.kind !== 3) ground.now?.land(x, f.r)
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
        g.globalAlpha = f.a * out * (still ? 0.45 : 1)
        if (f.L.kind === 2) {
          g.setTransform(dpr, 0, 0, dpr, x * dpr, f.y * dpr)
          g.rotate(f.turn)
          g.drawImage(f.img, -f.r, -f.r, f.r * 2, f.r * 2)
          g.setTransform(dpr, 0, 0, dpr, 0, 0)
        } else {
          g.drawImage(f.img, x - f.r, f.y - f.r, f.r * 2, f.r * 2)
        }
      }
      g.globalAlpha = 1
    }

    // As wide as the page and down to the bank's foot, wherever the page puts it
    // now. Only a new width, or a much longer fall, scatters the snow afresh.
    const size = () => {
      const foot = ground.now ? Math.round(ground.now.el.getBoundingClientRect().bottom + window.scrollY) : 0
      const wide = document.documentElement.clientWidth
      if (foot < 1 || (foot === h && wide === w)) return
      const scatter = wide !== w || Math.abs(foot - h) > h * 0.2
      w = wide
      h = foot
      dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MOST_PIXELS / (w * h)))
      canvas.style.height = `${h}px`
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (scatter) seed()
      draw(0)
    }

    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      if (h) {
        fallen += dt
        if (fallen > 3) arrived.current = true
        draw(dt)
      }
      raf = requestAnimationFrame(frame)
    }
    const stop = () => {
      cancelAnimationFrame(raf)
      raf = 0
    }
    // It rests while nobody can see it: in a hidden tab, or past the bank.
    const sync = () => {
      if (document.hidden || !seen || still) stop()
      else if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }

    size()
    sync()
    // The page above the bank can change its height: fonts, pictures, the bank
    // itself arriving.
    const ro = new ResizeObserver(size)
    ro.observe(document.body)
    const late = setInterval(size, 500)
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting || !h
      sync()
    }, { rootMargin: '200px' })
    io.observe(canvas)
    document.addEventListener('visibilitychange', sync)
    return () => {
      stop()
      clearInterval(late)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [theme, arrived])

  return <canvas ref={ref} className="hol-snow hol-piece" aria-hidden="true" />
}
