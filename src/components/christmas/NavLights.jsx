import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { prefersReducedMotion } from '../../lib/motion.js'
import { at, Cord, ofColour, useDrawnWidth, useShow } from './LightString.jsx'
import { bulbAt, hang, isLit, pageColour, SCALE, SHEET } from './lights.js'
import { settled, stepSpring } from './spring.js'

// Pixel-art fairy lights hung in swags from the bar's bottom edge, from the
// user's own drawing: bulbs in the committees' colours, each with a glow of
// square pixels, blinking through a little show (lights.js). On a committee's
// page the bulbs in its colour stay lit. They come on one after another from
// the right, the pointer passing by sets the nearest swinging, and a click on a
// bulb turns it off or on.
//
// The bulbs are a toy, not a control: hidden from a screen reader, and nothing
// here takes a click. The window is listened to instead, so a link or button
// that has scrolled under a bulb still gets its own.

const SWING = { stiffness: 46, damping: 2.4 }
const CONTROL = 'a, button, input, select, textarea, label, summary, iframe, [role="button"]'
// The floating Back button (BackButton.jsx) sits under the bar's left end from
// 1024px up, on every page but the home page: no bulbs over it.
const BACK = 136

export default function NavLights({ leaving, hidden = false }) {
  const boxRef = useRef(null)
  const w = useDrawnWidth(boxRef)
  const { pathname } = useLocation()
  const [stage, setStage] = useState('dark') // then 'starting', then 'on'
  const [off, setOff] = useState(() => new Set())
  const step = useShow()
  const nodes = useRef([])
  const sim = useRef({ states: [], raf: 0, last: 0 })

  const clear = pathname !== '/' && w * SCALE >= 1024 ? BACK / SCALE : 0
  const depth = w * SCALE < 640 ? 10 : 14
  const line = useMemo(() => hang(w, { clear, depth }), [w, clear, depth])
  const bulbs = w ? line.bulbs : NONE
  const own = pageColour(pathname)

  useEffect(() => {
    const raf = requestAnimationFrame(() => setStage('starting'))
    const t = setTimeout(() => setStage('on'), 2200)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(t)
    }
  }, [])

  useEffect(() => {
    const s = sim.current
    s.states = bulbs.map(() => ({ x: 0, v: 0 }))
    if (!bulbs.length || hidden) return undefined
    const still = prefersReducedMotion()

    const frame = (now) => {
      const dt = (now - s.last) / 1000
      s.last = now
      let moving = false
      s.states.forEach((st, i) => {
        if (st.x === 0 && st.v === 0) return
        const next = stepSpring(st, 0, SWING, dt)
        const rests = settled(next, 0, 0.04)
        st.x = rests ? 0 : next.x
        st.v = rests ? 0 : next.v
        if (!rests) moving = true
        if (nodes.current[i]) nodes.current[i].style.transform = rests ? '' : `rotate(${st.x.toFixed(2)}deg)`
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
      if (!box || !dx || e.clientY < box.top - 30 || e.clientY > box.top + 100) return
      const push = Math.max(-40, Math.min(40, dx * 3))
      bulbs.forEach((b, i) => {
        const d = Math.abs(b.x * SCALE + box.left - e.clientX)
        if (d > 64) return
        s.states[i].v += push * (1 - d / 64)
        kick()
      })
    }
    const onClick = (e) => {
      const box = boxRef.current?.getBoundingClientRect()
      if (!box || !(e.target instanceof Element) || e.target.closest(CONTROL)) return
      const i = bulbAt(bulbs, (e.clientX - box.left) / SCALE, (e.clientY - box.top) / SCALE)
      if (i < 0) return
      setOff((prev) => {
        const next = new Set(prev)
        if (!next.delete(i)) next.add(i)
        return next
      })
      if (still) return
      s.states[i].v += i % 2 ? 90 : -90
      kick()
    }
    if (!still) window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('click', onClick)
    const swinging = nodes.current
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('click', onClick)
      cancelAnimationFrame(s.raf)
      s.raf = 0
      swinging.forEach((el) => el && (el.style.transform = ''))
    }
  }, [bulbs, hidden])

  const { bulb, halo } = SHEET
  const lit = (b, i) => stage !== 'dark' && !leaving && !off.has(i) && (b.colour === own || isLit(i, step))
  const turn = (i) => ({ '--i': bulbs.length - 1 - i })

  return (
    <div
      ref={boxRef}
      className={`hol-lights hol-piece ${hidden ? 'is-hidden' : ''}`}
      data-stage={stage}
      aria-hidden="true"
    >
      {/* Every glow lies behind every bulb, so none washes over a neighbour. */}
      {bulbs.map((b, i) => (
        <span
          key={i}
          className="hol-px hol-glow"
          data-lit={lit(b, i)}
          style={{ ...at(b.x - 17, b.y + 1), ...ofColour(halo, b.colour), ...turn(i) }}
        />
      ))}
      {bulbs.map((b, i) => (
        <span
          key={i}
          ref={(el) => {
            nodes.current[i] = el
          }}
          className="hol-px hol-bulb"
          style={{ ...at(b.x - 6, b.y), ...ofColour(bulb, b.colour, bulb.off) }}
        >
          <span
            className="hol-px hol-bulb__lit"
            data-lit={lit(b, i)}
            style={{ ...ofColour(bulb, b.colour, bulb.on), ...turn(i) }}
          />
        </span>
      ))}
      {w > 0 && <Cord line={line} width={w} height={depth + 6} />}
    </div>
  )
}
const NONE = []
