import { useEffect, useMemo, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../lib/motion.js'
import { settled, stepSpring } from './spring.js'

// A string of warm fairy lights draped along the bar's bottom edge: a matt
// dark-green wire hung in shallow swags, a small socket and a glass bulb at
// each drop. They come on one after another from the right, where the ribbon
// was pulled. The pointer passing by sets the nearest bulbs swinging, and a
// click on a bulb turns it off or on.
//
// The bulbs are a toy, not a control: they are out of the tab order and
// hidden from a screen reader. Everything but the bulbs lets clicks through.

const SWING = { stiffness: 46, damping: 2.4 }
const H = 46

function layout(w) {
  const left = 14
  const right = w >= 1024 ? 78 : 50 // the ribbon's corner
  const span = Math.max(0, w - left - right)
  const swags = Math.max(2, Math.round(span / 150))
  const step = span / swags
  const sag = Math.min(12, step * 0.09)
  let wire = `M${left} 1.5`
  const bulbs = []
  for (let i = 0; i < swags; i++) {
    const x0 = left + i * step
    const x1 = x0 + step
    wire += `Q${(x0 + x1) / 2} ${1.5 + sag * 2} ${x1} 1.5`
    for (const t of [0.22, 0.5, 0.78]) {
      // A point on the swag: the same curve the wire is drawn with.
      const y = 1.5 + 2 * (1 - t) * t * sag * 2
      bulbs.push({ x: x0 + t * step, y })
    }
  }
  return { wire, bulbs }
}

export default function NavLights({ leaving, hidden = false }) {
  const boxRef = useRef(null)
  const [w, setW] = useState(0)
  const [lit, setLit] = useState(false)
  const [off, setOff] = useState(() => new Set())
  const nodes = useRef([])
  const sim = useRef({ states: [], raf: 0, last: 0 })

  useEffect(() => {
    const box = boxRef.current
    const ro = new ResizeObserver(() => setW(box.clientWidth))
    ro.observe(box)
    setW(box.clientWidth)
    const t = requestAnimationFrame(() => setLit(true))
    return () => {
      ro.disconnect()
      cancelAnimationFrame(t)
    }
  }, [])

  const { wire, bulbs } = useMemo(() => layout(w), [w])

  useEffect(() => {
    const s = sim.current
    s.states = bulbs.map(() => ({ x: 0, v: 0 }))
    if (prefersReducedMotion() || !bulbs.length) return undefined

    const frame = (now) => {
      const dt = (now - s.last) / 1000
      s.last = now
      let moving = false
      s.states.forEach((st, i) => {
        if (st.x === 0 && st.v === 0) return
        const next = stepSpring(st, 0, SWING, dt)
        if (settled(next, 0, 0.04)) {
          st.x = 0
          st.v = 0
        } else {
          st.x = next.x
          st.v = next.v
          moving = true
        }
        nodes.current[i]?.setAttribute(
          'transform',
          `translate(${bulbs[i].x.toFixed(1)} ${bulbs[i].y.toFixed(1)}) rotate(${st.x.toFixed(2)})`,
        )
      })
      s.raf = moving ? requestAnimationFrame(frame) : 0
    }
    const kick = () => {
      if (s.raf) return
      s.last = performance.now()
      s.raf = requestAnimationFrame(frame)
    }
    let px = null
    const onMove = (e) => {
      const box = boxRef.current?.getBoundingClientRect()
      const dx = px === null ? 0 : e.clientX - px
      px = e.clientX
      if (!box || !dx || e.clientY < box.top - 30 || e.clientY > box.bottom + 24) return
      const push = Math.max(-40, Math.min(40, dx * 3))
      let any = false
      bulbs.forEach((b, i) => {
        const d = Math.abs(b.x + box.left - e.clientX)
        if (d > 64) return
        s.states[i].v += push * (1 - d / 64)
        any = true
      })
      if (any) kick()
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(s.raf)
      s.raf = 0
    }
  }, [bulbs])

  const flip = (i) =>
    setOff((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })

  return (
    <div
      ref={boxRef}
      className={`hol-lights hol-piece ${hidden ? 'is-hidden' : ''}`}
      data-lit={lit && !leaving ? 'true' : 'false'}
      aria-hidden="true"
    >
      {w > 0 && (
        <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} focusable="false">
          <defs>
            <radialGradient id="hl-glass" cx="0.4" cy="0.42" r="0.75">
              <stop offset="0" stopColor="#FFFDF4" />
              <stop offset="0.38" stopColor="#FFE8B6" />
              <stop offset="1" stopColor="#F5B041" />
            </radialGradient>
            <radialGradient id="hl-dark" cx="0.4" cy="0.35" r="0.8">
              <stop offset="0" stopColor="#D9CDA6" />
              <stop offset="1" stopColor="#7E6E45" />
            </radialGradient>
            <radialGradient id="hl-halo">
              <stop offset="0" stopColor="var(--hol-glow)" stopOpacity="0.62" />
              <stop offset="0.35" stopColor="var(--hol-glow)" stopOpacity="0.2" />
              <stop offset="1" stopColor="var(--hol-glow)" stopOpacity="0" />
            </radialGradient>
            <g id="hl-bulb-off">
              <path d="M-2 5C-5.6 7.6-5.1 15 0 16.6C5.1 15 5.6 7.6 2 5Z" fill="url(#hl-dark)" />
            </g>
          </defs>
          <path d={wire} fill="none" stroke="#0F291E" strokeWidth="1.5" strokeLinecap="round" />
          <path d={wire} fill="none" stroke="#3F6B56" strokeWidth="0.5" strokeLinecap="round" transform="translate(0 -0.4)" opacity="0.7" />
          {bulbs.map((b, i) => (
            <g
              key={i}
              ref={(el) => (nodes.current[i] = el)}
              transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})`}
              className="hol-bulb"
              data-off={off.has(i) ? 'true' : undefined}
              style={{ '--i': bulbs.length - 1 - i }}
              onClick={() => flip(i)}
            >
              <use href="#hl-bulb-off" />
              <g className="hol-bulb__lit">
                <circle cy="11" r="17" fill="url(#hl-halo)" />
                <path d="M-2 5C-5.6 7.6-5.1 15 0 16.6C5.1 15 5.6 7.6 2 5Z" fill="url(#hl-glass)" />
                <ellipse cy="10.6" rx="1.3" ry="2.6" fill="#fff" opacity="0.9" />
              </g>
              <path d="M-3.6 7.6C-4.6 9.6-4.4 12-3.4 13.6" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.6" strokeLinecap="round" />
              <rect x="-2.3" y="0" width="4.6" height="5.4" rx="1" fill="#12382A" />
              <rect x="-2.3" y="0.8" width="4.6" height="0.8" fill="#3F6B56" opacity="0.7" />
              <circle cy="9" r="10" fill="transparent" className="hol-bulb__hit" />
            </g>
          ))}
        </svg>
      )}
    </div>
  )
}
