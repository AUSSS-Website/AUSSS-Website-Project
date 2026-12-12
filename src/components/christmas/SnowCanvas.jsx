import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../lib/motion.js'
import { useTheme } from '../../lib/theme.js'

// The snow. Two fixed canvases: one at the very bottom of the page's stacking
// context (Layout's root), so it falls behind cards, text and buttons, and a
// sparse one in front of the page for the few flakes nearest the lens: soft
// discs only, far out of focus, so no sharp shape ever crosses the text.
//
// Five depths behind, as a camera would see them: a dust of pinpoints, small
// soft flakes, then real six-armed crystals that turn as they fall, larger
// ones nearer, and a few big discs out of focus. Each depth falls, sways and
// answers the wind at its own rate, and the whole field shifts a little
// against the pointer, nearer layers more than far ones, which is what gives
// it depth, and the snow scrolls with the page it falls behind. When the theme
// comes on the snow starts at the top of the screen and falls into place, the
// nearest flakes first. It stops while the tab is hidden, draws one still
// frame for a reader who asked for less motion, and thins out on a phone.
//
// White snow does not show on the light theme's near-white page. There each
// flake is white with a cool blue edge and shadow, so it reads as snow and
// not as grey dots.

// kind: 0 pinpoint, 1 soft dot, 2 crystal, 3 disc out of focus
const BACK = [
  { n: 150, kind: 0, r: [1, 2.1], vy: [8, 16], sway: 3, a: [0.7, 1], depth: 0.15 },
  { n: 95, kind: 1, r: [2.4, 4.4], vy: [16, 28], sway: 9, a: [0.7, 1], depth: 0.3 },
  { n: 48, kind: 2, r: [7, 11], vy: [26, 42], sway: 16, a: [0.8, 1], depth: 0.5 },
  { n: 18, kind: 2, r: [12, 17], vy: [42, 60], sway: 22, a: [0.7, 1], depth: 0.75 },
  { n: 12, kind: 3, r: [18, 34], vy: [58, 84], sway: 26, a: [0.2, 0.36], depth: 1 },
]
const FRONT = [
  { n: 7, kind: 3, r: [24, 44], vy: [70, 100], sway: 30, a: [0.14, 0.26], depth: 1.6 },
]

const rnd = (a, b) => a + Math.random() * (b - a)
const easeOut = (p) => 1 - (1 - p) ** 2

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

function Field({ front }) {
  const ref = useRef(null)
  const theme = useTheme()
  // The fall from the top happens once, not again when the theme of the page
  // (light or dark) changes and the flakes are redrawn.
  const arrived = useRef(false)

  useEffect(() => {
    const canvas = ref.current
    const g = canvas.getContext('2d')
    const art = stamps(theme === 'dark')
    const layers = front ? FRONT : BACK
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
    // Seconds since the snow began to arrive, or null once it is all in place.
    let arriving = arrived.current || prefersReducedMotion() ? null : 0
    arrived.current = true

    const seed = () => {
      const thin = w < 768 ? 0.5 : w < 1280 ? 0.8 : 1
      flakes = []
      layers.forEach((L) => {
        const n = Math.max(front ? 2 : 4, Math.round(L.n * thin))
        for (let i = 0; i < n; i++) {
          const set = art[L.kind]
          flakes.push({
            L,
            img: set[i % set.length],
            x: rnd(0, w),
            y: rnd(0, h),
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
    }

    function draw(dt) {
      const scrollY = window.scrollY
      g.clearRect(0, 0, w, h)
      if (arriving !== null) {
        arriving += dt
        if (arriving > 5) arriving = null
      }
      wind += (windAim - wind) * Math.min(1, dt * 1.5)
      windAim *= Math.max(0, 1 - dt * 0.8)
      lookX += (aimX - lookX) * Math.min(1, dt * 3)
      lookY += (aimY - lookY) * Math.min(1, dt * 3)
      for (const f of flakes) {
        const d = f.L.depth
        f.phase += f.rate * dt
        f.turn += f.spin * dt
        f.y += f.vy * dt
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
        // The snow belongs to the scene and not to the glass: when the page
        // scrolls, the flakes go with it, the nearest ones all the way and the
        // far ones less, as things do at a distance. One that leaves at one
        // edge comes back in at the other.
        const span = h + pad * 2
        const held = f.y - scrollY * Math.min(1.15, 0.3 + d * 0.7) - lookY * d * 14
        let y = ((((held + pad) % span) + span) % span) - pad
        if (arriving !== null) {
          // Still on its way down from above the screen: far flakes take longer.
          const p = Math.min(1, arriving / (2.2 + (1.6 - Math.min(d, 1.6)) * 1.6))
          y -= (1 - easeOut(p)) * span
          if (y < -pad) continue
        }
        g.globalAlpha = f.a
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
    // A phone's address bar sliding away on a scroll changes the height alone:
    // the same snow carries on, and only a new width scatters it afresh.
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      const sameWidth = w === window.innerWidth && flakes.length > 0
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (!sameWidth) seed()
      draw(0)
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

    // The pointer's sideways travel leans the snow that way for a moment, and
    // where it rests shifts the layers against each other.
    let px = null
    const onMove = (e) => {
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
  }, [theme, front])

  return <canvas ref={ref} className={`hol-snow hol-piece ${front ? 'hol-snow--front' : ''}`} aria-hidden="true" />
}

export default function SnowCanvas() {
  return (
    <>
      <Field />
      <Field front />
    </>
  )
}
