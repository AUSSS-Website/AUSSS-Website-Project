import { useEffect, useId, useRef } from 'react'
import { committees } from '../../../data/society.js'
import { prefersReducedMotion } from '../../../lib/motion.js'
import { settled, stepSpring } from '../spring.js'
import { usePointerVars } from '../tilt.js'
import { PIXEL_TREE } from '../pixelTree.js'
import { spriteBackground } from '../sprite.js'

// The one small seasonal touch each page gets. Every piece is placed by its
// own absolute box (holiday.css), takes no room in the page, and lets clicks
// through unless it is meant to be played with.

const rnd = (a, b) => a + Math.random() * (b - a)

// A short spray of warm sparks from the middle of `el`, each on its own path
// and pace, falling a little as it fades. Nothing with reduced motion.
function burst(el, { count = 18, spread = 70, snow = false } = {}) {
  if (!el || prefersReducedMotion() || typeof el.animate !== 'function') return
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('span')
    const white = snow && i % 3 === 0
    dot.className = 'hol-spark'
    const size = rnd(2, white ? 5 : 4)
    dot.style.width = dot.style.height = `${size}px`
    dot.style.background = white ? '#fff' : i % 2 ? '#FFE8B6' : '#F5B041'
    if (!white) dot.style.boxShadow = '0 0 6px 1px rgb(245 176 65 / 0.7)'
    el.appendChild(dot)
    const a = rnd(0, Math.PI * 2)
    const d = rnd(spread * 0.35, spread)
    const x = Math.cos(a) * d
    const y = Math.sin(a) * d
    dot
      .animate(
        [
          { transform: 'translate(-50%,-50%) scale(0.2)', opacity: 0 },
          { transform: `translate(calc(-50% + ${x * 0.7}px),calc(-50% + ${y * 0.7}px)) scale(1)`, opacity: 1, offset: 0.25 },
          { transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y + rnd(14, 34)}px)) scale(0.4)`, opacity: 0 },
        ],
        { duration: rnd(700, 1300), delay: rnd(0, 140), easing: 'cubic-bezier(0.15,0.7,0.3,1)', fill: 'both' },
      )
      .finished.then(
        () => dot.remove(),
        () => dot.remove(),
      )
  }
}

// --- A sprig of fir with two berries ---------------------------------------

function SprigArt({ flip = false }) {
  const needles = []
  for (let i = 0; i < 13; i++) {
    const s = i / 12
    const x = 4 + s * 44
    const y = 15 - Math.sin(s * Math.PI * 0.9) * 7
    const l = 9 - s * 3
    needles.push(`M${x.toFixed(1)} ${y.toFixed(1)}l${(l * 0.75).toFixed(1)} ${(-l).toFixed(1)}`)
    needles.push(`M${x.toFixed(1)} ${y.toFixed(1)}l${(l * 0.9).toFixed(1)} ${(l * 0.8).toFixed(1)}`)
  }
  return (
    <g transform={flip ? 'translate(60 0) scale(-1 1)' : undefined}>
      <path d="M2 16C16 6 36 6 52 12" fill="none" stroke="#3E2A18" strokeWidth="1.1" strokeLinecap="round" />
      <path d={needles.join('')} fill="none" stroke="#1B4332" strokeWidth="1.3" strokeLinecap="round" />
      <path d={needles.filter((_, i) => i % 3 === 0).join('')} fill="none" stroke="#4F8F70" strokeWidth="0.7" strokeLinecap="round" />
    </g>
  )
}

function Berries({ x, y }) {
  return (
    <g>
      <circle cx={x} cy={y} r="3" fill="#8B2635" />
      <circle cx={x + 4.6} cy={y + 2.6} r="2.6" fill="#9B1B30" />
      <circle cx={x - 0.9} cy={y - 0.9} r="0.9" fill="#fff" opacity="0.6" />
      <circle cx={x + 3.9} cy={y + 1.8} r="0.8" fill="#fff" opacity="0.55" />
    </g>
  )
}

// Two sprigs meeting at a pair of berries: a divider under a page's heading.
export function sprig() {
  return (
    <svg className="hol-sprig hol-piece" viewBox="0 0 124 26" aria-hidden="true" focusable="false">
      <g transform="translate(62 2) scale(-1 1)">
        <SprigArt />
      </g>
      <g transform="translate(62 2)">
        <SprigArt />
      </g>
      <Berries x={60} y={15} />
    </svg>
  )
}

// --- Home: evergreen and gold round the anniversary badge -------------------

export function heroFlourish() {
  return (
    <>
      <svg className="hol-flourish hol-flourish--l hol-piece" viewBox="0 0 60 26" aria-hidden="true" focusable="false">
        <SprigArt flip />
        <Berries x={50} y={16} />
      </svg>
      <svg className="hol-flourish hol-flourish--r hol-piece" viewBox="0 0 60 26" aria-hidden="true" focusable="false">
        <SprigArt />
        <path d="M4 14C0 9 1 5 5 6C8 7 8 11 6 14C10 12 13 14 12 17C11 20 6 19 4 14Z" fill="#C9A24D" />
        <path d="M5 15L2 23L5 21L6.5 24L7 15Z" fill="#B58A32" />
        <path d="M2.6 8.4C3.6 7 5.6 7.6 6 9.4" fill="none" stroke="#FFF3CF" strokeWidth="0.7" strokeLinecap="round" />
      </svg>
    </>
  )
}

// --- Committee pages: the committee's own bauble off the tree ---------------

const HANG = { stiffness: 30, damping: 1.5 }

export function hangingBauble({ abbr }) {
  const c = committees.find((k) => k.abbr === abbr)
  const ref = useRef(null)
  const boxRef = useRef(null)
  const sim = useRef({ st: { x: 0, v: 0 }, raf: 0, last: 0 })
  usePointerVars(boxRef, 420)

  const nudge = (e) => {
    const s = sim.current
    if (prefersReducedMotion()) return
    if (Math.abs(s.st.v) < 30) s.st.v += (e.movementX < 0 ? -1 : 1) * 70
    if (s.raf) return
    s.last = performance.now()
    const frame = (now) => {
      s.st = stepSpring(s.st, 0, HANG, (now - s.last) / 1000)
      s.last = now
      const still = settled(s.st, 0, 0.04)
      if (still) s.st = { x: 0, v: 0 }
      if (ref.current) ref.current.style.transform = `rotate(${s.st.x.toFixed(2)}deg)`
      s.raf = still ? 0 : requestAnimationFrame(frame)
    }
    s.raf = requestAnimationFrame(frame)
  }
  // The frame loop must not outlive the page it hangs on.
  useEffect(() => {
    const s = sim.current
    return () => cancelAnimationFrame(s.raf)
  }, [])
  // A small swing as it arrives, so it reads as hanging.
  useEffect(() => {
    const t = setTimeout(() => nudge({ movementX: 1 }), 500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abbr])

  if (!c || !PIXEL_TREE.at[c.abbr]) return null
  return (
    <span ref={boxRef} className="hol-hang hol-piece" aria-hidden="true">
      <span ref={ref} className="hol-hang__swing" onPointerEnter={nudge} onPointerDown={nudge}>
        <span className="hol-hang__thread" />
        <span className="hol-hang__art" style={spriteBackground(c.abbr)} />
      </span>
    </span>
  )
}

// --- Exchange pages: a wax seal --------------------------------------------

export function waxSeal() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  // A hand-pressed edge: the radius wobbles round the circle.
  let edge = ''
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2
    const r = 46 + Math.sin(a * 5 + 1) * 1.8 + Math.sin(a * 9) * 1.2 + Math.cos(a * 3 + 2) * 1.4
    edge += `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`
  }
  return (
    <span className="hol-seal hol-tilt hol-piece" data-tilt="16" aria-hidden="true">
      <svg viewBox="-50 -50 100 100" focusable="false">
        <defs>
          <radialGradient id={`${id}w`} cx="0.36" cy="0.3" r="0.85">
            <stop offset="0" stopColor="#C2475A" />
            <stop offset="0.45" stopColor="#9B1B30" />
            <stop offset="1" stopColor="#5E0C1B" />
          </radialGradient>
          <path id={`${id}c`} d="M-30 0A30 30 0 1 1 30 0A30 30 0 1 1-30 0" />
        </defs>
        {/* The wax has a thickness: its own shape again, lower and darker. */}
        <path d={`${edge}Z`} fill="#4A0713" transform="translate(1.2 3)" />
        <path d={`${edge}Z`} fill={`url(#${id}w)`} />
        <circle r="37" fill="#6E0D1E" opacity="0.5" />
        <circle r="36" fill={`url(#${id}w)`} />
        <circle r="36" fill="none" stroke="#4A0713" strokeOpacity="0.6" strokeWidth="1" />
        <circle r="34.6" fill="none" stroke="#E08C9A" strokeOpacity="0.4" strokeWidth="0.6" />
        <text fontSize="6.6" fontWeight="700" letterSpacing="1.9" fill="#F0C2C9" fillOpacity="0.85" fontFamily="Inter, system-ui, sans-serif">
          <textPath href={`#${id}c`} startOffset="2%">
            WINTER EXCHANGE SEASON · AUSSS ·
          </textPath>
        </text>
        {/* A paper plane, pressed into the wax. */}
        <g transform="rotate(-18)">
          <path d="M-15 1L16-12L5 14L0 4Z" fill="#7A1022" />
          <path d="M-15 1L16-12L0 4Z" fill="#B63A4E" />
          <path d="M16-12L0 4L5 14Z" fill="#8E1729" />
          <path d="M-15 1L16-12" fill="none" stroke="#F0C2C9" strokeOpacity="0.6" strokeWidth="0.6" />
        </g>
        <path className="hol-seal__shine" d="M-36-22A44 44 0 0 1 4-45" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </span>
  )
}

// --- Merch: a satin tag across a card's corner ------------------------------

export function ribbonTag() {
  return (
    <span className="hol-tag hol-piece" aria-hidden="true">
      <span>Festive pick</span>
    </span>
  )
}

// --- Cart drawer: a sprig by the heading, and sparks when something lands ---

export function cartFlourish({ count = 0, open = false }) {
  const ref = useRef(null)
  const was = useRef(count)
  const owed = useRef(false)
  useEffect(() => {
    if (count > was.current) {
      if (open) burst(ref.current, { count: 14, spread: 46 })
      else owed.current = true // it plays when the drawer next opens
    }
    was.current = count
  }, [count, open])
  useEffect(() => {
    if (!open || !owed.current) return undefined
    owed.current = false
    const t = setTimeout(() => burst(ref.current, { count: 14, spread: 46 }), 320)
    return () => clearTimeout(t)
  }, [open])
  return (
    <span ref={ref} className="hol-cart hol-piece" aria-hidden="true">
      <svg viewBox="0 0 60 26" focusable="false">
        <SprigArt />
        <Berries x={6} y={17} />
      </svg>
    </span>
  )
}

// --- Events: a small warm star on what is still to come ---------------------

export function upcomingStar() {
  return (
    <span className="hol-upstar hol-piece" aria-hidden="true">
      <svg viewBox="-12 -12 24 24" focusable="false">
        <path d="M0-9L2.2-2.2L9 0L2.2 2.2L0 9L-2.2 2.2L-9 0L-2.2-2.2Z" fill="#FFE8B6" />
        <path d="M0-9L0 0L2.2-2.2ZM9 0L0 0L2.2 2.2ZM0 9L0 0L-2.2 2.2ZM-9 0L0 0L-2.2-2.2Z" fill="#fff" opacity="0.6" />
      </svg>
    </span>
  )
}

// --- Magazine: a bookmark ribbon over the cover -----------------------------

export function bookmark() {
  return (
    <svg className="hol-bookmark hol-piece" viewBox="0 0 16 52" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="hbm" x1="0" x2="1">
          <stop offset="0" stopColor="#5E0C1B" />
          <stop offset="0.4" stopColor="#B02A43" />
          <stop offset="1" stopColor="#6E0D1E" />
        </linearGradient>
        <linearGradient id="hbf" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#FFF3CF" />
          <stop offset="0.5" stopColor="#C9A24D" />
          <stop offset="1" stopColor="#8A6A22" />
        </linearGradient>
      </defs>
      <path d="M1 0H15V50L8 43L1 50Z" fill="url(#hbm)" />
      <path d="M3.4 0V44.6M12.6 0V44.6" stroke="url(#hbf)" strokeWidth="0.9" />
      <path d="M8 12L9.3 15.7L13 17L9.3 18.3L8 22L6.7 18.3L3 17L6.7 15.7Z" fill="url(#hbf)" />
    </svg>
  )
}

// --- Sorting quiz: the result comes unwrapped -------------------------------

export function quizUnwrap() {
  const ref = useRef(null)
  useEffect(() => {
    if (prefersReducedMotion()) return undefined
    const t = setTimeout(() => burst(ref.current, { count: 30, spread: 120, snow: true }), 620)
    return () => clearTimeout(t)
  }, [])
  return (
    <span ref={ref} className="hol-unwrap" aria-hidden="true">
      <span className="hol-unwrap__band hol-unwrap__band--h" />
      <span className="hol-unwrap__band hol-unwrap__band--v" />
      <span className="hol-unwrap__knot" />
    </span>
  )
}
