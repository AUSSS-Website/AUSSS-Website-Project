import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../lib/motion.js'
import { useTheme } from '../../lib/theme.js'
import { bank, ground, land, mounds } from './drift.js'

// Where the snow ends on the home page: a pixel-art snowbank along the break
// between the tree and the next section. The flakes that fall behind the page
// (SnowCanvas.jsx) land on it and it slowly piles up, as far as its mounds go.
// It lies in the space between the two sections, so it moves nothing.

const SCALE = 2 // CSS pixels to a drawn one, as the lights have
// While nobody is looking it goes on snowing: flakes a second for each 1000px.
const UNSEEN = 5
const UNSEEN_MOST_S = 90

// From the top down: the lit edge, the snow, and its shade towards the ground.
const TONES = {
  light: { edge: [126, 164, 200], snow: [255, 255, 255], shade: [229, 239, 249], deep: [204, 221, 238] },
  dark: { edge: [255, 255, 255], snow: [226, 238, 250], shade: [184, 207, 230], deep: [139, 170, 201] },
}

function paint(canvas, heights, tones) {
  const { width: cols, height: rows } = canvas
  const g = canvas.getContext('2d')
  const out = g.createImageData(cols, rows)
  for (let x = 0; x < cols; x++) {
    const h = heights[x]
    for (let k = 0; k < h; k++) {
      const down = h - 1 - k // rows under the surface
      const speck = (x + k) % 2
      let tone = tones.deep
      if (down === 0) tone = tones.edge
      else if (down < 6 + speck * 2) tone = tones.snow
      else if (down < 15 + speck * 3) tone = tones.shade
      // A glint here and there, always in the same places.
      if (down > 2 && (x * 73 + k * 151) % 397 === 0) tone = tones.edge
      out.data.set([...tone, 255], ((rows - 1 - k) * cols + x) * 4)
    }
  }
  g.putImageData(out, 0, 0)
}

export default function SnowDrift() {
  const ref = useRef(null)
  const heap = useRef(null) // kept when the theme's colours change
  const theme = useTheme()

  useEffect(() => {
    const canvas = ref.current
    const tones = TONES[theme === 'dark' ? 'dark' : 'light']
    const still = prefersReducedMotion()
    let raf = 0
    let seen = false
    let leftAt = performance.now()

    const redraw = () => {
      if (raf || !heap.current) return
      raf = requestAnimationFrame(() => {
        raf = 0
        paint(canvas, heap.current.heights, tones)
      })
    }
    const size = () => {
      const box = canvas.parentElement
      const cols = Math.ceil(box.clientWidth / SCALE)
      const rows = Math.round((box.clientHeight * 0.7) / SCALE)
      if (!cols || !rows) return
      if (heap.current?.heights.length !== cols || heap.current.rows !== rows) {
        const caps = mounds(cols, rows)
        heap.current = { rows, caps, heights: bank(caps, still ? 0.8 : 0.4) }
      }
      canvas.width = cols
      canvas.height = rows
      canvas.style.width = `${cols * SCALE}px`
      canvas.style.height = `${rows * SCALE}px`
      paint(canvas, heap.current.heights, tones)
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(canvas.parentElement)

    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !seen && !still && heap.current) {
        const { heights, caps } = heap.current
        const gone = Math.min(UNSEEN_MOST_S, (performance.now() - leftAt) / 1000)
        const flakes = (gone * UNSEEN * heights.length * SCALE) / 1000
        for (let i = 0; i < flakes; i++) land(heights, caps, Math.random() * heights.length, 3)
        redraw()
      }
      if (!e.isIntersecting && seen) leftAt = performance.now()
      seen = e.isIntersecting
    })
    io.observe(canvas)

    const here = {
      el: canvas,
      top: (x) => (heap.current?.heights[Math.floor(x / SCALE)] ?? 0) * SCALE,
      land: (x, r) => {
        if (heap.current && land(heap.current.heights, heap.current.caps, x / SCALE, r / SCALE)) redraw()
      },
    }
    ground.now = here
    return () => {
      if (ground.now === here) ground.now = null
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
    }
  }, [theme])

  return (
    <div className="hol-drift hol-piece" aria-hidden="true">
      <canvas ref={ref} />
    </div>
  )
}
