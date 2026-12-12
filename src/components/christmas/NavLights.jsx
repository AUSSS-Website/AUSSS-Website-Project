import { useEffect, useMemo, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../lib/motion.js'
import { settled, stepSpring } from './spring.js'
import sheet from '../../assets/christmas/bulbs.webp'

// Coloured Christmas lights hung from the two ends of the bar's bottom edge,
// sagging towards the middle as a hung string does: two dark-green wires
// twisted around each other, and at every turn a glass bulb in its socket,
// red, green, blue and yellow in turn, each glowing in its own colour and
// twinkling out of step with its neighbours. The bulbs are 3D renders
// (scripts/holiday/render-bulbs.py in Blender, packed by pack-bulbs.mjs into
// one sheet: a column a colour, the lit row over the unlit one). They come on one after
// another from the right. The pointer passing by sets the nearest bulbs
// swinging, and a click on a bulb turns it off or on.
//
// The bulbs are a toy, not a control: they are out of the tab order and
// hidden from a screen reader. Everything but the bulbs lets clicks through.

const SWING = { stiffness: 46, damping: 2.4 }

// In the sheet's column order. glow: the halo, as "r g b".
const COLOURS = [
  { id: 'r', glow: '255 70 56' },
  { id: 'g', glow: '52 214 96' },
  { id: 'b', glow: '70 150 255' },
  { id: 'y', glow: '255 204 60' },
]
// One bulb's cell on the sheet, and its size on the bar.
const CELL = [104, 256]
const BULB = [20, 20 * (256 / 104)]

// One bulb off the sheet, its socket's top at the origin.
function Render({ colour, lit }) {
  return (
    <svg
      x={-BULB[0] / 2}
      y={-1.5}
      width={BULB[0]}
      height={BULB[1]}
      viewBox={`${colour * CELL[0]} ${lit ? 0 : CELL[1]} ${CELL[0]} ${CELL[1]}`}
    >
      <image href={sheet} width={CELL[0] * 4} height={CELL[1] * 2} />
    </svg>
  )
}
const MID = 6 // the line the two wires twist about
const AMP = 4.2 // how far each swings from it

function layout(w) {
  const left = 6
  const span = Math.max(0, w - left * 2)
  // How far the middle of the string hangs below its two ends.
  const sag = Math.max(10, Math.min(30, w * 0.022))
  const drop = (x) => {
    const t = span ? (x - left) / span : 0
    return sag * 4 * t * (1 - t)
  }
  // One half-turn of the twist is about 38px, fitted to the bar's width.
  const turns = Math.max(4, Math.round(span / 38))
  const step = span / turns
  let over = `M${left} ${MID}`
  let under = over
  const bulbs = []
  for (let i = 0; i < turns; i++) {
    const x0 = left + i * step
    const xc = x0 + step / 2
    const x1 = x0 + step
    const dir = i % 2 ? -1 : 1
    const end = `${x1.toFixed(1)} ${(MID + drop(x1)).toFixed(1)}`
    over += `Q${xc.toFixed(1)} ${(MID + drop(xc) + dir * AMP * 2).toFixed(1)} ${end}`
    under += `Q${xc.toFixed(1)} ${(MID + drop(xc) - dir * AMP * 2).toFixed(1)} ${end}`
    // A bulb hangs from the lower wire on every other turn, tipped a little
    // one way and then the other.
    if (i % 2) continue
    const n = bulbs.length
    bulbs.push({ x: xc, y: MID + drop(xc) + AMP - 2, tilt: (n % 3) * 7 - 7, colour: n % COLOURS.length })
  }
  return { over, under, bulbs, height: Math.ceil(MID + AMP + sag + BULB[1] + 16) }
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

  const { over, under, bulbs, height: H } = useMemo(() => layout(w), [w])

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
      if (!box || !dx || e.clientY < box.top - 30 || e.clientY > box.top + H + 10) return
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
              <radialGradient key={c.id} id={`hl-halo-${c.id}`}>
                <stop offset="0" stopColor={`rgb(${c.glow})`} stopOpacity="0.95" />
                <stop offset="0.35" stopColor={`rgb(${c.glow})`} stopOpacity="0.45" />
                <stop offset="1" stopColor={`rgb(${c.glow})`} stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>
          {/* The wire behind, then the one in front, a shade apart so the
              twist reads. */}
          <path d={under} fill="none" stroke="#0B2117" strokeWidth="2.2" strokeLinecap="round" />
          <path d={over} fill="none" stroke="#1F5A40" strokeWidth="2.2" strokeLinecap="round" />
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
                <g className="hol-bulb__body">
                  <Render colour={b.colour} lit={false} />
                </g>
                <g className="hol-bulb__lit">
                  <circle className="hol-bulb__halo" cy="28" r="42" fill={`url(#hl-halo-${c.id})`} />
                  <Render colour={b.colour} lit />
                </g>
                <ellipse cy="26" rx="9" ry="20" fill="transparent" className="hol-bulb__hit" />
              </g>
            )
          })}
        </svg>
      )}
    </div>
  )
}
