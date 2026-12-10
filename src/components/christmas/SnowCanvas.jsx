import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../lib/motion.js'
import { useTheme } from '../../lib/theme.js'

// Snow behind the page: one fixed canvas under everything the page draws
// (Layout's root is its own stacking context, and this sits at the bottom of
// it), so cards, text and buttons are never snowed on.
//
// Three depths, as a lens would see them: far flakes small, sharp and slow;
// middle flakes soft, swaying on the wind; a few near ones large, out of focus
// and quicker. The pointer stirs a little wind. It stops while the tab is
// hidden, draws one still frame for a reader who asked for less motion, and
// thins out on a phone.
//
// White snow does not show on the light theme's near-white page, so there the
// flakes are a cool blue-grey.

const LAYERS = [
  { n: 70, r: [0.6, 1.3], vy: [10, 20], sway: 4, a: [0.35, 0.7], soft: 0 },
  { n: 38, r: [1.6, 3], vy: [24, 40], sway: 14, a: [0.3, 0.6], soft: 1 },
  { n: 7, r: [7, 13], vy: [48, 72], sway: 22, a: [0.07, 0.14], soft: 2 },
]
const INK = { dark: '255,255,255', light: '112,146,176' }

const rnd = (a, b) => a + Math.random() * (b - a)

// A flake drawn once and stamped many times: a disc that fades to nothing at
// its edge, sharper or softer by depth.
function stamp(ink, soft) {
  const size = 64
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  const core = soft === 0 ? 0.7 : soft === 1 ? 0.25 : 0.45
  grad.addColorStop(0, `rgba(${ink},1)`)
  grad.addColorStop(core, `rgba(${ink},${soft === 2 ? 0.85 : 0.9})`)
  grad.addColorStop(1, `rgba(${ink},0)`)
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  return c
}

export default function SnowCanvas() {
  const ref = useRef(null)
  const theme = useTheme()

  useEffect(() => {
    const canvas = ref.current
    const g = canvas.getContext('2d')
    const ink = INK[theme] || INK.light
    const stamps = [stamp(ink, 0), stamp(ink, 1), stamp(ink, 2)]
    // The light page needs more of each flake to show at all.
    const gain = theme === 'dark' ? 1 : 1.35
    let w = 0
    let h = 0
    let flakes = []
    let raf = 0
    let last = 0
    let wind = 0
    let windAim = 0

    const seed = () => {
      const thin = w < 768 ? 0.45 : w < 1280 ? 0.75 : 1
      flakes = []
      LAYERS.forEach((L, depth) => {
        const n = Math.round(L.n * thin)
        for (let i = 0; i < n; i++) {
          flakes.push({
            depth,
            x: rnd(0, w),
            y: rnd(0, h),
            r: rnd(...L.r),
            vy: rnd(...L.vy),
            a: Math.min(1, rnd(...L.a) * gain),
            sway: rnd(0.4, 1) * L.sway,
            phase: rnd(0, Math.PI * 2),
            rate: rnd(0.3, 0.9),
          })
        }
      })
    }

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      seed()
      draw(0)
    }

    function draw(dt) {
      g.clearRect(0, 0, w, h)
      wind += (windAim - wind) * Math.min(1, dt * 1.5)
      windAim *= Math.max(0, 1 - dt * 0.8)
      for (const f of flakes) {
        f.phase += f.rate * dt
        f.y += f.vy * dt
        f.x += (Math.cos(f.phase) * f.sway * 0.5 + wind * (0.4 + f.depth * 0.5)) * dt
        if (f.y - f.r > h) {
          f.y = -f.r
          f.x = rnd(0, w)
        }
        if (f.x < -f.r) f.x = w + f.r
        else if (f.x > w + f.r) f.x = -f.r
        g.globalAlpha = f.a
        g.drawImage(stamps[f.depth], f.x - f.r, f.y - f.r, f.r * 2, f.r * 2)
      }
      g.globalAlpha = 1
    }

    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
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

    // The pointer's sideways travel leans the snow that way for a moment.
    let px = null
    const onMove = (e) => {
      if (px !== null) windAim = Math.max(-26, Math.min(26, windAim + (e.clientX - px) * 0.25))
      px = e.clientX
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
