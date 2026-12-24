import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../lib/motion.js'
import { useTheme } from '../../lib/theme.js'
import { ground } from './drift.js'
import { snowfall } from './snowfall.js'

// The snow: it belongs to the page. One canvas, from the top of the page down to
// where the snow ends: on the home page the foot of the bank under the tree
// (SnowDrift.jsx), on every other page the footer, which the flakes slip behind.
// It is at the very bottom of the page's stacking context (Layout's root): the snow falls behind cards, text and
// buttons, and the browser scrolls it with the rest. The words keep themselves
// readable, with a halo in the page's colour (holiday.css).
//
// What falls on it, and how, is snowfall.js. Here is what it needs to know of the
// page: how tall the fall is, the shape of the bank if there is one, and whether anybody can see
// it. A reader who asked for less motion gets one still frame.

// The canvas is as long as the fall, so it is drawn a little coarser where the
// screen is so large and fine that it would grow past this.
const MOST_PIXELS = 6_000_000
const LOOK_EVERY_MS = 250

// The canvas handed to a worker, where the browser can draw in one; else drawn
// from here. Returns how to talk to it and how to end it.
function begin(canvas, first, onAnswer) {
  const able =
    typeof Worker === 'function' &&
    typeof OffscreenCanvas === 'function' &&
    canvas.transferControlToOffscreen &&
    new OffscreenCanvas(1, 1).getContext('2d')
  if (able) {
    const worker = new Worker(new URL('./snow.worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = (e) => onAnswer(e.data)
    const off = canvas.transferControlToOffscreen()
    worker.postMessage({ ...first, canvas: off }, [off])
    return { tell: (msg) => worker.postMessage(msg), end: () => worker.terminate() }
  }
  const tell = snowfall(onAnswer)
  tell({ ...first, canvas })
  return { tell, end: () => tell({ run: false }) }
}

// `arrived` is a ref the shell keeps: whether the first fall has happened.
// `home` is whether this is the home page, the one with the bank.
export default function SnowCanvas({ home, arrived }) {
  const ref = useRef(null)
  const theme = useTheme()

  useEffect(() => {
    // A canvas can be handed over only once, so each run has its own.
    const canvas = document.createElement('canvas')
    canvas.className = 'hol-snow hol-piece'
    ref.current.append(canvas)
    const still = prefersReducedMotion()
    const snow = begin(canvas, { dark: theme === 'dark', still, fromAbove: !arrived.current && !still, reading: !home }, (answer) => {
      if (answer.begun) arrived.current = true
      if (answer.landed) ground.now?.land(answer.landed)
    })
    let w = 0
    let h = 0
    let version = -1
    let seen = true

    // As wide as the page and down to where the snow ends, wherever the page puts it.
    const look = () => {
      const bank = home ? ground.now : null
      const end = home ? bank?.el : document.getElementById('main-content')
      if (!end) return
      const shape = bank?.shape()
      if (shape && shape.version !== version) {
        version = shape.version
        snow.tell({ bank: Uint8Array.from(shape.heights), scale: shape.scale })
      }
      const foot = Math.round(end.getBoundingClientRect().bottom + window.scrollY)
      const wide = document.documentElement.clientWidth
      if (foot < 1 || (foot === h && wide === w)) return
      w = wide
      h = foot
      const sharpest = w < 768 ? 1.5 : 2
      const dpr = Math.min(window.devicePixelRatio || 1, sharpest, Math.sqrt(MOST_PIXELS / (w * h)))
      canvas.style.height = `${h}px`
      snow.tell({ size: [w, h, dpr] })
    }
    // It rests while nobody can see it: in a hidden tab, or past where the snow ends.
    const sync = () => snow.tell({ run: !document.hidden && seen && !still })

    look()
    sync()
    // The page can change its height: fonts, pictures, the bank arriving, another
    // page taking this one's place.
    const ro = new ResizeObserver(look)
    ro.observe(document.body)
    const timer = setInterval(() => {
      if (seen && !document.hidden) look()
    }, LOOK_EVERY_MS)
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting || !h
      sync()
    }, { rootMargin: '200px' })
    io.observe(canvas)
    document.addEventListener('visibilitychange', sync)
    return () => {
      clearInterval(timer)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', sync)
      snow.end()
      canvas.remove()
    }
  }, [theme, home, arrived])

  return <div ref={ref} aria-hidden="true" />
}
