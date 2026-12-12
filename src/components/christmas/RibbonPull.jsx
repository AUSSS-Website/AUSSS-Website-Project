import { useEffect, useRef, useState } from 'react'
import { CHRISTMAS_FEATURE_ENABLED } from './flag.js'
import { setHolidayActive, useHolidayActive } from '../../lib/holiday.js'
import { prefersReducedMotion } from '../../lib/motion.js'
import { rubberBand, settled, stepSpring } from './spring.js'
import './RibbonPull.css'

// A red Christmas banner (snow along its top, snowflakes, CHRISTMAS read down it)
// held to the bar's bottom edge by a rod, top right:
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
const LENGTH = 330 / 120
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
              viewBox="0 0 120 460"
              aria-hidden="true"
              focusable="false"
            >
              <defs>
                {/* Printed cloth: a flat Christmas red, a shade darker where
                    the edges turn away. */}
                <linearGradient id="rb-satin" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0" stopColor="#8E1519" />
                  <stop offset="0.12" stopColor="#A81F24" />
                  <stop offset="0.5" stopColor="#B4262B" />
                  <stop offset="0.88" stopColor="#A81F24" />
                  <stop offset="1" stopColor="#8A1418" />
                </linearGradient>
                <g id="rb-flake" fill="none" stroke="#fff" strokeWidth="0.16" strokeLinecap="round">
                  <path d="M0-1V1M-0.87-0.5L0.87 0.5M-0.87 0.5L0.87-0.5" />
                  <path d="M-0.3-0.72L0-0.5L0.3-0.72M-0.3 0.72L0 0.5L0.3 0.72M-0.77-0.1L-0.43-0.25L-0.47-0.62M0.77-0.1L0.43-0.25L0.47-0.62M-0.77 0.1L-0.43 0.25L-0.47 0.62M0.77 0.1L0.43 0.25L0.47 0.62" />
                </g>
              </defs>

              <path d="M0 0H120V450H0Z" fill="url(#rb-satin)" />
              {/* Snow lying along the top (it starts where the ribbon comes
                  out, 120 units down), and drifted at the foot. */}
              <path
                d="M0 120H120V150Q113 160 105 151Q98 143 90 153Q81 164 71 152Q64 144 56 154Q47 164 38 153Q31 145 23 155Q12 166 0 152Z"
                fill="#fff"
              />
              <path d="M0 450V442Q10 434 22 440Q36 447 50 439Q64 432 78 440Q92 448 104 439Q112 434 120 441V450Z" fill="#fff" />
              <use href="#rb-flake" transform="translate(22 172) scale(7)" />
              <use href="#rb-flake" transform="translate(98 166) scale(5.5)" />
              <use href="#rb-flake" transform="translate(100 216) scale(7.5)" />
              <use href="#rb-flake" transform="translate(18 240) scale(6)" />
              <use href="#rb-flake" transform="translate(102 276) scale(5.5)" />
              <use href="#rb-flake" transform="translate(19 300) scale(7.5)" />
              <use href="#rb-flake" transform="translate(100 334) scale(7)" />
              <use href="#rb-flake" transform="translate(20 362) scale(5.5)" />
              <use href="#rb-flake" transform="translate(101 392) scale(6.5)" />
              <use href="#rb-flake" transform="translate(18 418) scale(6)" />
              <g fill="#fff" opacity="0.9">
                <circle cx="40" cy="160" r="1.6" />
                <circle cx="82" cy="176" r="1.3" />
                <circle cx="14" cy="204" r="1.5" />
                <circle cx="106" cy="246" r="1.4" />
                <circle cx="12" cy="270" r="1.6" />
                <circle cx="108" cy="306" r="1.3" />
                <circle cx="14" cy="332" r="1.4" />
                <circle cx="106" cy="362" r="1.5" />
                <circle cx="12" cy="392" r="1.4" />
                <circle cx="104" cy="424" r="1.3" />
              </g>
              {/* The greeting, read down the banner, each letter with the
                  printed shadow of the cloth ones. */}
              <g
                fontFamily="Georgia, 'Times New Roman', serif"
                fontWeight="700"
                fontSize="29"
                textAnchor="middle"
              >
                <text x="61.5" y="197.3" fill="#6E0F14">C</text>
                <text x="60" y="196" fill="#fff">C</text>
                <text x="61.5" y="226.3" fill="#6E0F14">H</text>
                <text x="60" y="225" fill="#fff">H</text>
                <text x="61.5" y="255.3" fill="#6E0F14">R</text>
                <text x="60" y="254" fill="#fff">R</text>
                <text x="61.5" y="284.3" fill="#6E0F14">I</text>
                <text x="60" y="283" fill="#fff">I</text>
                <text x="61.5" y="313.3" fill="#6E0F14">S</text>
                <text x="60" y="312" fill="#fff">S</text>
                <text x="61.5" y="342.3" fill="#6E0F14">T</text>
                <text x="60" y="341" fill="#fff">T</text>
                <text x="61.5" y="371.3" fill="#6E0F14">M</text>
                <text x="60" y="370" fill="#fff">M</text>
                <text x="61.5" y="400.3" fill="#6E0F14">A</text>
                <text x="60" y="399" fill="#fff">A</text>
                <text x="61.5" y="429.3" fill="#6E0F14">S</text>
                <text x="60" y="428" fill="#fff">S</text>
              </g>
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
