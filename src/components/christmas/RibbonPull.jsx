import { useEffect, useRef, useState } from 'react'
import { CHRISTMAS_FEATURE_ENABLED } from './flag.js'
import { setHolidayActive, useHolidayActive } from '../../lib/holiday.js'
import { prefersReducedMotion } from '../../lib/motion.js'
import { rubberBand, settled, stepSpring } from './spring.js'
import './RibbonPull.css'

// The red satin ribbon held to the bar's bottom edge by a brass bar, top right:
// the one seasonal thing a visitor sees before they ask for more. Pulling it
// down past its catch (or a click, a tap, Enter or Space) turns the holiday
// theme on, and the same again packs it away.
//
// It is a pull cord: more ribbon slides out from behind the brass bar as
// it is drawn down, with a rubber band's resistance, and it springs back when
// let go. Two springs run it, one for the pull and one for the sway, stepped
// in a frame loop that only runs while something is moving. Styles are written
// straight to the elements, so a drag never re-renders React.
//
// While the theme is on the ribbon is rolled up behind the bar, out of the
// page's way, with a short tab left hanging; pulling the tab packs the theme
// away and the ribbon unrolls to its full length again.
//
// With reduced motion nothing springs: a click switches the theme and the
// ribbon is simply short or long.

const PULL = { stiffness: 260, damping: 11 }
const SWAY = { stiffness: 58, damping: 4.2 }
// Rolling up and unrolling is slower and softer than the snap back from a pull.
const ROLL = { stiffness: 90, damping: 13 }
// Of the ribbon's width: its full hanging length, and the tab left when rolled.
const LENGTH = 234 / 120
const TAB = 1

function Ribbon({ hidden }) {
  const active = useHolidayActive()
  const [armed, setArmed] = useState(false)
  const rootRef = useRef(null)
  const btnRef = useRef(null)
  const swingRef = useRef(null)
  const slideRef = useRef(null)
  const sim = useRef({
    y: { x: 0, v: 0 },
    rest: 0,
    rolling: false,
    a: { x: 0, v: 0 },
    aimA: 0,
    raf: 0,
    last: 0,
    dragging: false,
    armed: false,
    moved: false,
    skipClick: false,
    startX: 0,
    startY: 0,
    w: 30,
  })

  const paint = () => {
    const s = sim.current
    if (slideRef.current) slideRef.current.style.transform = `translate3d(0,${s.y.x.toFixed(2)}px,0)`
    if (swingRef.current) swingRef.current.style.transform = `rotate(${s.a.x.toFixed(2)}deg)`
    btnRef.current?.style.setProperty('--pull', Math.max(0, s.y.x - s.rest).toFixed(1))
  }

  const kick = () => {
    const s = sim.current
    if (s.raf) return
    s.last = performance.now()
    const frame = (now) => {
      const dt = (now - s.last) / 1000
      s.last = now
      if (!s.dragging) s.y = stepSpring(s.y, s.rest, s.rolling ? ROLL : PULL, dt)
      s.a = stepSpring(s.a, s.aimA, SWAY, dt)
      paint()
      if (!s.dragging && settled(s.y, s.rest) && settled(s.a, 0)) {
        s.rolling = false
        s.y = { x: s.rest, v: 0 }
        s.a = { x: 0, v: 0 }
        paint()
        s.raf = 0
        return
      }
      s.raf = requestAnimationFrame(frame)
    }
    s.raf = requestAnimationFrame(frame)
  }

  // One small sway a moment after the page opens, so the ribbon is noticed.
  // Once, not a loop.
  useEffect(() => {
    const s = sim.current
    if (prefersReducedMotion()) return undefined
    const t = setTimeout(() => {
      s.a.v += 22
      kick()
    }, 1400)
    return () => {
      clearTimeout(t)
      cancelAnimationFrame(s.raf)
      s.raf = 0
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // On the desktop bar the ribbon hangs from behind the "Check membership"
  // button: centred on it, its top out of sight behind the button (the ribbon
  // sits under the bar's controls there, and its brass bar is not drawn),
  // wherever the bar's width puts that. Where the button is not shown (the
  // phone bar) the stylesheet's place, under the bar at the right edge, stands.
  useEffect(() => {
    const root = rootRef.current
    const anchor = document.querySelector('[data-ribbon-anchor]')
    if (!root || !anchor) return undefined
    const place = () => {
      const r = anchor.getBoundingClientRect()
      if (!r.width) {
        root.style.right = ''
        root.style.top = ''
        delete root.dataset.hung
        return
      }
      const bar = root.offsetParent?.getBoundingClientRect().top ?? 0
      root.style.top = `${((r.top + r.bottom) / 2 - bar).toFixed(1)}px`
      root.dataset.hung = 'true'
      const right = document.documentElement.clientWidth - (r.left + r.right) / 2 - root.offsetWidth / 2
      root.style.right = `${Math.max(0, right).toFixed(1)}px`
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(anchor)
    ro.observe(document.documentElement)
    return () => ro.disconnect()
  }, [])

  // Rolled up while the theme is on, let down while it is off.
  useEffect(() => {
    const s = sim.current
    const w = slideRef.current?.getBoundingClientRect().width || s.w
    s.w = w
    s.rest = active ? -w * (LENGTH - TAB) : 0
    if (prefersReducedMotion()) {
      s.y = { x: s.rest, v: 0 }
      paint()
      return
    }
    s.rolling = true
    kick()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  const toggle = () => setHolidayActive(!active)

  const onPointerDown = (e) => {
    const s = sim.current
    s.skipClick = false
    if (e.button !== 0 || prefersReducedMotion()) return
    s.w = slideRef.current?.getBoundingClientRect().width || 30
    s.dragging = true
    s.rolling = false
    s.moved = false
    s.startX = e.clientX
    s.startY = e.clientY
    e.currentTarget.setPointerCapture?.(e.pointerId)
    kick()
  }

  const onPointerMove = (e) => {
    const s = sim.current
    if (!s.dragging) return
    const dy = e.clientY - s.startY
    const dx = e.clientX - s.startX
    if (Math.abs(dy) > 4 || Math.abs(dx) > 4) s.moved = true
    // The ribbon gives less the further it is drawn, and never more than the
    // length tucked behind the bar.
    s.y = { x: s.rest + rubberBand(dy, s.w), v: 0 }
    s.aimA = Math.max(-6, Math.min(6, -dx * 0.08))
    const nowArmed = s.y.x - s.rest >= s.w * 0.4
    if (nowArmed !== s.armed) {
      s.armed = nowArmed
      setArmed(nowArmed)
      // The catch: a tick under the thumb where the phone can give one.
      if (nowArmed) {
        try {
          navigator.vibrate?.(8)
        } catch {
          /* no haptics here */
        }
      }
    }
  }

  const release = () => {
    const s = sim.current
    if (!s.dragging) return
    s.dragging = false
    s.aimA = 0
    if (s.moved) {
      s.skipClick = true
      if (s.armed) toggle()
    }
    s.armed = false
    setArmed(false)
    kick()
  }

  // A click, a tap, Enter or Space: the ribbon dips as if tugged and the theme
  // switches. A drag that ended on the button also sends a click, which is not
  // a second pull.
  const onClick = () => {
    const s = sim.current
    if (s.skipClick) {
      s.skipClick = false
      return
    }
    toggle()
    if (prefersReducedMotion()) return
    const w = slideRef.current?.getBoundingClientRect().width || 30
    s.y.v += w * 6
    s.a.v += 14
    kick()
  }

  return (
    <div ref={rootRef} className={`ribbon-pull ${hidden ? 'is-hidden' : ''}`}>
      <button
        ref={btnRef}
        type="button"
        className="ribbon-pull__btn"
        aria-pressed={active}
        aria-label="Holiday mode"
        aria-describedby="ribbon-pull-tip"
        data-armed={armed ? 'true' : undefined}
        tabIndex={hidden ? -1 : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        onClick={onClick}
      >
        <span ref={swingRef} className="ribbon-pull__swing">
          <span className="ribbon-pull__clip">
            <svg
              ref={slideRef}
              className="ribbon-pull__ribbon"
              viewBox="0 0 120 364"
              aria-hidden="true"
              focusable="false"
            >
              <defs>
                {/* Satin across its width: dark where the edges turn away, one
                    soft band of sheen left of centre. */}
                <linearGradient id="rb-satin" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0" stopColor="#6A0C1F" />
                  <stop offset="0.16" stopColor="#A01D36" />
                  <stop offset="0.38" stopColor="#C8405A" />
                  <stop offset="0.6" stopColor="#A01D36" />
                  <stop offset="1" stopColor="#640A1C" />
                </linearGradient>
                {/* Down its length: shade under the bar, shade at the tails. */}
                <linearGradient id="rb-fall" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0.34" stopColor="#000" stopOpacity="0.24" />
                  <stop offset="0.44" stopColor="#000" stopOpacity="0" />
                  <stop offset="0.86" stopColor="#000" stopOpacity="0" />
                  <stop offset="0.99" stopColor="#000" stopOpacity="0.16" />
                </linearGradient>
                <path id="rb-shape" d="M0 0H120V354L60 318L0 354Z" />
              </defs>

              <use href="#rb-shape" fill="url(#rb-satin)" />
              <use href="#rb-shape" fill="url(#rb-fall)" />
              {/* A gold band down each edge. */}
              <path d="M9 0V344M111 0V344" fill="none" stroke="#E2BC62" strokeWidth="2.6" />

            </svg>
          </span>
        </span>
        {/* The brass bar that holds the ribbon to the bar's edge. It is wider
            than the ribbon and never moves, so the ribbon's top always meets
            the header however it sways. */}
        <span className="ribbon-pull__clasp" aria-hidden="true" />
      </button>
      <span id="ribbon-pull-tip" role="tooltip" className="ribbon-pull__tip">
        {active ? 'Pull to pack away' : 'Pull for holiday mode'}
      </span>
    </div>
  )
}

export default function RibbonPull({ hidden = false }) {
  return CHRISTMAS_FEATURE_ENABLED ? <Ribbon hidden={hidden} /> : null
}
