import { useEffect, useMemo, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../lib/motion.js'
import { settled, stepSpring } from './spring.js'

// Coloured Christmas lights along the bar's bottom edge: two dark-green wires
// twisted around each other, and at every turn a small socket and a glass
// bulb, red, green, blue and yellow in turn, each glowing in its own colour
// and twinkling out of step with its neighbours. They come on one after
// another from the right. The pointer passing by sets the nearest bulbs
// swinging, and a click on a bulb turns it off or on.
//
// The bulbs are a toy, not a control: they are out of the tab order and
// hidden from a screen reader. Everything but the bulbs lets clicks through.

const SWING = { stiffness: 46, damping: 2.4 }
const H = 46

// glass: light centre, body, dark rim; glow: the halo, as "r g b".
const COLOURS = [
  { id: 'r', glass: ['#FFD3CC', '#F0392B', '#A3150C'], glow: '255 70 56' },
  { id: 'g', glass: ['#D6FFD9', '#25B84A', '#0C7426'], glow: '52 214 96' },
  { id: 'b', glass: ['#D3E8FF', '#2B7BF0', '#0F47A8'], glow: '70 150 255' },
  { id: 'y', glass: ['#FFF8D0', '#FFC629', '#C98A06'], glow: '255 204 60' },
]
const MID = 6 // the line the two wires twist about
const AMP = 4.2 // how far each swings from it

function layout(w) {
  const left = 10
  const span = Math.max(0, w - left * 2)
  // One half-turn of the twist is about 30px, fitted to the bar's width.
  const turns = Math.max(4, Math.round(span / 30))
  const step = span / turns
  let over = `M${left} ${MID}`
  let under = over
  const bulbs = []
  for (let i = 0; i < turns; i++) {
    const x0 = left + i * step
    const cx = (x0 + step / 2).toFixed(1)
    const x1 = (x0 + step).toFixed(1)
    const dir = i % 2 ? -1 : 1
    over += `Q${cx} ${MID + dir * AMP * 2} ${x1} ${MID}`
    under += `Q${cx} ${MID - dir * AMP * 2} ${x1} ${MID}`
    // A bulb hangs from whichever wire is the lower one on this turn, tipped
    // a little one way and then the other.
    bulbs.push({ x: x0 + step / 2, y: MID + AMP - 1, tilt: (i % 3) * 7 - 7, colour: i % COLOURS.length })
  }
  return { over, under, bulbs }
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

  const { over, under, bulbs } = useMemo(() => layout(w), [w])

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
          `translate(${bulbs[i].x.toFixed(1)} ${bulbs[i].y.toFixed(1)}) rotate(${(bulbs[i].tilt + st.x).toFixed(2)})`,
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
            {COLOURS.map((c) => (
              <radialGradient key={c.id} id={`hl-glass-${c.id}`} cx="0.4" cy="0.4" r="0.8">
                <stop offset="0" stopColor={c.glass[0]} />
                <stop offset="0.45" stopColor={c.glass[1]} />
                <stop offset="1" stopColor={c.glass[2]} />
              </radialGradient>
            ))}
            {COLOURS.map((c) => (
              <radialGradient key={c.id} id={`hl-halo-${c.id}`}>
                <stop offset="0" stopColor={`rgb(${c.glow})`} stopOpacity="0.7" />
                <stop offset="0.4" stopColor={`rgb(${c.glow})`} stopOpacity="0.24" />
                <stop offset="1" stopColor={`rgb(${c.glow})`} stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>
          {/* The wire behind, then the one in front, a shade apart so the
              twist reads. */}
          <path d={under} fill="none" stroke="#0B2117" strokeWidth="1.7" strokeLinecap="round" />
          <path d={over} fill="none" stroke="#1F5A40" strokeWidth="1.7" strokeLinecap="round" />
          {bulbs.map((b, i) => {
            const c = COLOURS[b.colour]
            return (
              <g
                key={i}
                ref={(el) => (nodes.current[i] = el)}
                transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) rotate(${b.tilt})`}
                className="hol-bulb"
                data-off={off.has(i) ? 'true' : undefined}
                style={{ '--i': bulbs.length - 1 - i, '--c': b.colour }}
                onClick={() => flip(i)}
              >
                {/* Unlit: the same glass, dull. */}
                <path d="M-2.4 5C-6.4 8-5.8 16.4 0 18.4C5.8 16.4 6.4 8 2.4 5Z" fill={c.glass[2]} opacity="0.55" />
                <g className="hol-bulb__lit">
                  <circle className="hol-bulb__halo" cy="12" r="20" fill={`url(#hl-halo-${c.id})`} />
                  <path d="M-2.4 5C-6.4 8-5.8 16.4 0 18.4C5.8 16.4 6.4 8 2.4 5Z" fill={`url(#hl-glass-${c.id})`} />
                  <ellipse cx="-1.6" cy="10" rx="1.1" ry="2.6" fill="#fff" opacity="0.8" />
                </g>
                <rect x="-2.6" y="0" width="5.2" height="5.6" rx="1" fill="#12382A" />
                <rect x="-2.6" y="0.9" width="5.2" height="0.9" fill="#3F6B56" opacity="0.7" />
                <circle cy="10" r="11" fill="transparent" className="hol-bulb__hit" />
              </g>
            )
          })}
        </svg>
      )}
    </div>
  )
}
