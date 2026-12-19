import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../lib/motion.js'
import { useTheme } from '../../lib/theme.js'
import { bank, dig, ground, land, mounds, settle, slump } from './drift.js'

// Where the snow ends on the home page: a pixel-art snowbank along the break
// between the tree and the next section. The flakes that fall behind the page
// (SnowCanvas.jsx) land on it and it slowly piles up, as far as its mounds go.
// It lies in the space between the two sections, so it moves nothing.
//
// It is there to be played with: a pointer drawn through it ploughs a furrow and
// throws the snow ahead, and a press sends up a burst. What is thrown comes down
// again and the walls slide in, so no snow is lost. A finger ploughs sideways and
// scrolls up and down. It also calls Dash to play in it (Dash.jsx), through `ground`.

const SCALE = 2 // CSS pixels to a drawn one, as the lights have
// The plough and the burst, in drawn pixels across either side.
const PLOUGH = 6
const BURST = 13
// Thrown snow: how many bits at once, how fast it falls, how far above the bank
// it can be seen.
const MOST_BITS = 220
const GRAVITY = 300
const ABOVE = 80

// From the top down: the lit edge, the snow, and its shade towards the ground.
const TONES = {
  light: { edge: [126, 164, 200], snow: [255, 255, 255], shade: [229, 239, 249], deep: [204, 221, 238] },
  dark: { edge: [255, 255, 255], snow: [226, 238, 250], shade: [184, 207, 230], deep: [139, 170, 201] },
}
const packed = ([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0

function paint(canvas, heights, tones) {
  const { width: cols, height: rows } = canvas
  const g = canvas.getContext('2d')
  const out = g.createImageData(cols, rows)
  const px = new Uint32Array(out.data.buffer)
  const edge = packed(tones.edge)
  const snow = packed(tones.snow)
  const shade = packed(tones.shade)
  const deep = packed(tones.deep)
  for (let x = 0; x < cols; x++) {
    const h = Math.min(rows, heights[x])
    for (let k = 0; k < h; k++) {
      const down = h - 1 - k // rows under the surface
      const speck = (x + k) % 2
      let tone = deep
      if (down === 0) tone = edge
      else if (down < 6 + speck * 2) tone = snow
      else if (down < 15 + speck * 3) tone = shade
      // A glint here and there, always in the same places.
      if (down > 2 && (x * 73 + k * 151) % 397 === 0) tone = edge
      px[(rows - 1 - k) * cols + x] = tone
    }
  }
  g.putImageData(out, 0, 0)
}

export default function SnowDrift() {
  const ref = useRef(null)
  const airRef = useRef(null)
  const heap = useRef(null) // kept when the theme's colours change
  const theme = useTheme()

  useEffect(() => {
    const canvas = ref.current
    const air = airRef.current
    const sky = air.getContext('2d')
    const tones = TONES[theme === 'dark' ? 'dark' : 'light']
    const inAir = [tones.edge, tones.snow, tones.shade].map((c) => `rgb(${c})`)
    const still = prefersReducedMotion()
    let raf = 0
    let last = 0
    let seen = false
    let stale = false // it has changed since it was painted
    let loose = false // its walls may still be sliding
    let bits = []

    // Runs while something moves, and paints only what can be seen.
    const wake = () => {
      if (!raf && heap.current && (seen || bits.length || loose)) raf = requestAnimationFrame(frame)
    }
    const changed = () => {
      heap.current.version++
      stale = true
    }
    function frame(now) {
      raf = 0
      const { heights, brim } = heap.current
      const dt = Math.min(0.04, (now - (last || now)) / 1000)
      last = now
      if (bits.length) {
        sky.clearRect(0, 0, air.width, air.height)
        bits = bits.filter((b) => {
          b.vy += GRAVITY * dt
          b.x = Math.max(0, Math.min(heights.length - 1, b.x + b.vx * dt))
          b.y -= b.vy * dt
          const x = Math.round(b.x)
          if (b.vy > 0 && b.y <= heights[x]) {
            for (let i = 0; i < b.snow; i++) settle(heights, brim, x + (i % 3) - 1)
            if (b.snow) changed()
            return false
          }
          sky.fillStyle = b.tone
          sky.fillRect(x, Math.round(air.height - b.y), b.size, b.size)
          return true
        })
        if (!bits.length) sky.clearRect(0, 0, air.width, air.height)
      }
      if (loose) {
        loose = false
        for (let i = 0; i < 4; i++) loose = slump(heights) || loose
        if (loose) changed()
      }
      if (stale && seen) {
        stale = false
        paint(canvas, heights, tones)
      }
      if (bits.length || loose) wake()
      else last = 0
    }

    // `snow` pixels go up from (x, y), in drawn pixels, about the way of `push`.
    const toss = (x, y, snow, push, up, most = 14) => {
      const n = Math.min(most, MOST_BITS - bits.length)
      if (n <= 0) {
        for (let i = 0; i < snow; i++) settle(heap.current.heights, heap.current.brim, x)
        return
      }
      for (let i = 0; i < n; i++) {
        bits.push({
          x: x + (Math.random() * 2 - 1) * 4,
          y: y + Math.random() * 3,
          vx: push * (0.3 + Math.random() * 0.8) + (Math.random() * 2 - 1) * 28,
          vy: -up * (0.35 + Math.random() * 0.75),
          size: 1 + Math.floor(Math.random() * 3),
          tone: inAir[Math.floor(Math.random() * 3)],
          // Every pixel dug up is carried by one bit or another.
          snow: Math.floor(snow / n) + (i < snow % n ? 1 : 0),
        })
      }
    }
    const through = (x, y, r, push, up, most) => {
      const snow = dig(heap.current.heights, x, y, r)
      if (!snow) return false
      toss(x, y + 2, snow, push, up, most)
      loose = true
      changed()
      wake()
      return true
    }

    const size = () => {
      const box = canvas.parentElement
      const cols = Math.ceil(box.clientWidth / SCALE)
      const rows = Math.round((box.clientHeight * 0.7) / SCALE)
      if (!cols || !rows) return
      if (heap.current?.heights.length !== cols || heap.current.rows !== rows) {
        const caps = mounds(cols, rows)
        // Thrown snow may lie higher than fallen snow does.
        const brim = caps.map((cap) => Math.min(rows, cap + 8))
        heap.current = { rows, caps, brim, heights: bank(caps, still ? 0.8 : 0.6), version: (heap.current?.version ?? 0) + 1 }
        bits = []
      }
      for (const [el, tall] of [[canvas, rows], [air, rows + ABOVE]]) {
        el.width = cols
        el.height = tall
        el.style.width = `${cols * SCALE}px`
        el.style.height = `${tall * SCALE}px`
      }
      paint(canvas, heap.current.heights, tones)
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(canvas.parentElement)

    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting
      if (stale) wake()
    })
    io.observe(canvas)

    const here = {
      el: canvas,
      touchedAt: -Infinity,
      touchedX: 0,
      top: (x) => (heap.current?.heights[Math.floor(x / SCALE)] ?? 0) * SCALE,
      shape: () => heap.current && { heights: heap.current.heights, scale: SCALE, version: heap.current.version },
      land: (list) => {
        if (!heap.current) return
        let grew = false
        for (let i = 0; i < list.length; i += 2) {
          grew = land(heap.current.heights, heap.current.caps, list[i] / SCALE, list[i + 1] / SCALE) || grew
        }
        if (!grew) return
        changed()
        wake()
      },
      plough: (x, r, push = 0, up = 70) => {
        if (!heap.current) return
        const at = x / SCALE
        through(at, (heap.current.heights[Math.round(at)] ?? 0) + (r / SCALE) * 0.35, r / SCALE, push, up)
      },
      puff: (x, y, n) => {
        if (!heap.current) return
        toss(x / SCALE, y / SCALE, 0, 0, 60, n)
        wake()
      },
    }
    ground.now = here

    // --- The reader's hand ---
    let was = null
    const spot = (e) => {
      const box = canvas.getBoundingClientRect()
      return { x: (e.clientX - box.left) / SCALE, y: (box.bottom - e.clientY) / SCALE, t: e.timeStamp }
    }
    const touched = (e) => {
      here.touchedAt = performance.now()
      here.touchedX = e.clientX
    }
    const onMove = (e) => {
      const to = spot(e)
      if (was && heap.current) {
        const far = Math.hypot(to.x - was.x, to.y - was.y)
        const speed = (to.x - was.x) / Math.max(0.008, (to.t - was.t) / 1000)
        const push = Math.max(-130, Math.min(130, speed * 0.35))
        const steps = Math.min(40, Math.ceil(far / (PLOUGH * 0.7)))
        for (let i = 1; i <= steps; i++) {
          const k = i / steps
          const dug = through(was.x + (to.x - was.x) * k, was.y + (to.y - was.y) * k, PLOUGH, push, 50 + Math.abs(push) * 0.6, 6)
          if (dug) touched(e)
        }
      }
      was = to
    }
    const onDown = (e) => {
      was = spot(e)
      if (heap.current && was.y < heap.current.heights[Math.floor(was.x)] + 6 && through(was.x, Math.max(was.y, 4), BURST, 0, 190, 60)) {
        touched(e)
      }
    }
    const onLeave = () => {
      was = null
    }
    const hand = { pointermove: onMove, pointerdown: onDown, pointerleave: onLeave, pointercancel: onLeave }
    if (!still) for (const [name, f] of Object.entries(hand)) canvas.addEventListener(name, f)

    return () => {
      if (ground.now === here) ground.now = null
      cancelAnimationFrame(raf)
      // What is in the air as the colours change comes down at once.
      for (const b of bits) for (let i = 0; i < b.snow; i++) settle(heap.current.heights, heap.current.brim, b.x)
      ro.disconnect()
      io.disconnect()
      for (const [name, f] of Object.entries(hand)) canvas.removeEventListener(name, f)
    }
  }, [theme])

  return (
    <div className="hol-drift hol-piece" aria-hidden="true">
      <canvas ref={ref} className="hol-drift__bank" />
      <canvas ref={airRef} className="hol-drift__air" />
    </div>
  )
}
