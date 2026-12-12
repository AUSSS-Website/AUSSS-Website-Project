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
// With reduced motion nothing moves: a click switches the theme and that is all.

const PULL = { stiffness: 260, damping: 11 }
const SWAY = { stiffness: 58, damping: 4.2 }

function Ribbon({ hidden }) {
  const active = useHolidayActive()
  const [armed, setArmed] = useState(false)
  const btnRef = useRef(null)
  const swingRef = useRef(null)
  const slideRef = useRef(null)
  const sim = useRef({
    y: { x: 0, v: 0 },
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
    btnRef.current?.style.setProperty('--pull', s.y.x.toFixed(1))
  }

  const kick = () => {
    const s = sim.current
    if (s.raf) return
    s.last = performance.now()
    const frame = (now) => {
      const dt = (now - s.last) / 1000
      s.last = now
      if (!s.dragging) s.y = stepSpring(s.y, 0, PULL, dt)
      s.a = stepSpring(s.a, s.aimA, SWAY, dt)
      paint()
      if (!s.dragging && settled(s.y, 0) && settled(s.a, 0)) {
        s.y = { x: 0, v: 0 }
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

  const toggle = () => setHolidayActive(!active)

  const onPointerDown = (e) => {
    const s = sim.current
    s.skipClick = false
    if (e.button !== 0 || prefersReducedMotion()) return
    s.w = slideRef.current?.getBoundingClientRect().width || 30
    s.dragging = true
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
    // length tucked behind the clasp.
    s.y = { x: rubberBand(dy, s.w * 3), v: 0 }
    s.aimA = Math.max(-6, Math.min(6, -dx * 0.08))
    const nowArmed = s.y.x >= s.w * 1.1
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
    s.y.v += w * 23
    s.a.v += 14
    kick()
  }

  return (
    <div className={`ribbon-pull ${hidden ? 'is-hidden' : ''}`}>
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
              viewBox="0 0 40 240"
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
                  <stop offset="0.5" stopColor="#000" stopOpacity="0.22" />
                  <stop offset="0.62" stopColor="#000" stopOpacity="0" />
                  <stop offset="0.8" stopColor="#000" stopOpacity="0" />
                  <stop offset="0.9" stopColor="#000" stopOpacity="0.16" />
                </linearGradient>
                <radialGradient id="rb-brass" cx="0.36" cy="0.3" r="0.8">
                  <stop offset="0" stopColor="#FFF3CF" />
                  <stop offset="0.3" stopColor="#EBC76C" />
                  <stop offset="1" stopColor="#8A641C" />
                </radialGradient>
                <path id="rb-shape" d="M3 0H37V214L20 197L3 214Z" />
              </defs>

              <use href="#rb-shape" fill="url(#rb-satin)" />
              <use href="#rb-shape" fill="url(#rb-fall)" />
              {/* A gold band down each edge. */}
              <path d="M7 0V208M33 0V208" fill="none" stroke="#E2BC62" strokeWidth="1.6" />

              {/* The bell, hung from the notch. */}
              <path d="M20 197V214" stroke="#B58A32" strokeWidth="1.2" />
              <g className="ribbon-pull__bell">
                <circle cx="20" cy="223" r="10" fill="url(#rb-brass)" />
                <path d="M12.4 226Q20 230 27.6 226" fill="none" stroke="#4A330C" strokeWidth="1.5" strokeLinecap="round" />
                <ellipse cx="16" cy="218.4" rx="3" ry="1.7" fill="#fff" opacity="0.7" transform="rotate(-32 16 218.4)" />
                <path
                  className="ribbon-pull__glint"
                  d="M15.5 211.5L16.6 217.4L22.5 218.5L16.6 219.6L15.5 225.5L14.4 219.6L8.5 218.5L14.4 217.4Z"
                  fill="#fff"
                />
              </g>
            </svg>
          </span>
        </span>
        {/* The brass bar that holds the ribbon to the bar's edge. It is wider
            than the ribbon and never moves, so the ribbon's top always meets
            the header however it sways. */}
        <svg className="ribbon-pull__clasp" viewBox="0 0 48 9" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="rb-plate" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#F4DE9E" />
              <stop offset="0.5" stopColor="#CDA650" />
              <stop offset="1" stopColor="#86641E" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="48" height="9" rx="2.5" fill="url(#rb-plate)" />
          <rect x="1.5" y="1.2" width="45" height="1.2" rx="0.6" fill="#fff" opacity="0.5" />
        </svg>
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
