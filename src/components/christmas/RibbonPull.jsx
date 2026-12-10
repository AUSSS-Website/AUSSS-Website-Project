import { useEffect, useRef, useState } from 'react'
import { CHRISTMAS_FEATURE_ENABLED } from './flag.js'
import { setHolidayActive, useHolidayActive } from '../../lib/holiday.js'
import { prefersReducedMotion } from '../../lib/motion.js'
import { rubberBand, settled, stepSpring } from './spring.js'
import './RibbonPull.css'

// The red satin ribbon that hangs from the bar's bottom edge at the top right:
// the one seasonal thing a visitor sees before they ask for more. Pulling it
// down past its catch (or a click, a tap, Enter or Space) turns the holiday
// theme on, and the same again packs it away.
//
// It is a pull cord: more ribbon slides out from behind a small brass clasp as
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
    if (swingRef.current) swingRef.current.style.transform = `perspective(260px) rotateY(${(s.a.x * 2.6 + s.y.x * 0.12).toFixed(2)}deg) rotate(${s.a.x.toFixed(2)}deg)`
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
      s.a.v += 34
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
    s.aimA = Math.max(-11, Math.min(11, -dx * 0.12))
    const nowArmed = s.y.x >= s.w * 1.4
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
              viewBox="0 0 40 270"
              aria-hidden="true"
              focusable="false"
            >
              <defs>
                {/* Satin across its width: dark at the edges where it curls
                    away, one bright band of sheen left of centre. */}
                <linearGradient id="rb-satin" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0" stopColor="#55081A" />
                  <stop offset="0.12" stopColor="#8B1528" />
                  <stop offset="0.3" stopColor="#B02A43" />
                  <stop offset="0.4" stopColor="#D2566B" />
                  <stop offset="0.5" stopColor="#A62139" />
                  <stop offset="0.8" stopColor="#7A1022" />
                  <stop offset="1" stopColor="#4F0717" />
                </linearGradient>
                {/* And down its length: the soft ripples of hanging cloth. */}
                <linearGradient id="rb-fall" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#000" stopOpacity="0.28" />
                  <stop offset="0.3" stopColor="#000" stopOpacity="0" />
                  <stop offset="0.52" stopColor="#fff" stopOpacity="0.13" />
                  <stop offset="0.68" stopColor="#000" stopOpacity="0.1" />
                  <stop offset="0.84" stopColor="#fff" stopOpacity="0.08" />
                  <stop offset="1" stopColor="#000" stopOpacity="0.22" />
                </linearGradient>
                <linearGradient id="rb-gold" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#F3DDA0" />
                  <stop offset="1" stopColor="#B58A32" />
                </linearGradient>
                <radialGradient id="rb-brass" cx="0.36" cy="0.3" r="0.8">
                  <stop offset="0" stopColor="#FFF6DC" />
                  <stop offset="0.22" stopColor="#F2D382" />
                  <stop offset="0.6" stopColor="#C9A24D" />
                  <stop offset="1" stopColor="#6B4C16" />
                </radialGradient>
                <pattern id="rb-weave" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
                  <rect width="2.4" height="1" fill="#fff" opacity="0.05" />
                </pattern>
                <path id="rb-shape" d="M7 0H33V236L20 222L7 236Z" />
              </defs>

              <use href="#rb-shape" fill="url(#rb-satin)" />
              <use href="#rb-shape" fill="url(#rb-weave)" />
              <use href="#rb-shape" fill="url(#rb-fall)" />
              {/* The cut of the swallowtail catches a little shadow. */}
              <path d="M7 236L20 222L33 236L33 226L20 213L7 226Z" fill="#2A030B" opacity="0.2" />
              {/* Gold thread stitched down each edge. */}
              <path
                d="M10.2 0V231M29.8 0V231"
                fill="none"
                stroke="url(#rb-gold)"
                strokeWidth="0.7"
                strokeDasharray="2.1 1.5"
                strokeLinecap="round"
              />
              <path d="M7.4 0V235M32.6 0V235" fill="none" stroke="#fff" strokeOpacity="0.12" strokeWidth="0.4" />

              {/* The bell on its thread, hung from the notch. */}
              <path d="M20 222V243" stroke="#B58A32" strokeWidth="0.8" />
              <circle cx="20" cy="244.2" r="2.1" fill="none" stroke="url(#rb-gold)" strokeWidth="1.1" />
              <g className="ribbon-pull__bell">
                <circle cx="20" cy="254" r="8" fill="url(#rb-brass)" />
                <circle cx="20" cy="254" r="7.6" fill="none" stroke="#FFE8B6" strokeOpacity="0.45" strokeWidth="0.5" />
                <path d="M13.2 256.2Q20 259.6 26.8 256.2" fill="none" stroke="#3E2A0A" strokeWidth="1.1" strokeLinecap="round" />
                <circle cx="13.6" cy="256.3" r="1.15" fill="#3E2A0A" />
                <circle cx="26.4" cy="256.3" r="1.15" fill="#3E2A0A" />
                <ellipse cx="16.8" cy="250.2" rx="2.6" ry="1.5" fill="#fff" opacity="0.75" transform="rotate(-32 16.8 250.2)" />
                <path
                  className="ribbon-pull__glint"
                  d="M16.5 244.5L17.4 249.1L22 250L17.4 250.9L16.5 255.5L15.6 250.9L11 250L15.6 249.1Z"
                  fill="#fff"
                />
              </g>
            </svg>
          </span>
        </span>
        {/* The clasp the ribbon runs through, and the shadow it throws. */}
        <svg className="ribbon-pull__clasp" viewBox="0 0 40 14" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="rb-plate" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#F6E4AE" />
              <stop offset="0.45" stopColor="#C9A24D" />
              <stop offset="1" stopColor="#7C5D1C" />
            </linearGradient>
            <linearGradient id="rb-under" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#1B0207" stopOpacity="0.55" />
              <stop offset="1" stopColor="#1B0207" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect x="7" y="5" width="26" height="9" fill="url(#rb-under)" />
          <rect x="3" y="0" width="34" height="5.6" rx="2" fill="url(#rb-plate)" />
          <rect x="3.6" y="0.6" width="32.8" height="1" rx="0.5" fill="#fff" opacity="0.45" />
          <circle cx="6.6" cy="2.9" r="0.9" fill="#6B4C16" />
          <circle cx="33.4" cy="2.9" r="0.9" fill="#6B4C16" />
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
