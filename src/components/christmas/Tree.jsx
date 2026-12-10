import { useEffect, useRef, useState } from 'react'
import { committees } from '../../data/society.js'
import { useTermVars } from '../../hooks/useCurrentTerm.js'
import { prefersReducedMotion } from '../../lib/motion.js'
import { settled, stepSpring } from './spring.js'
import { TREE } from './treeShape.js'
import Bauble from './ornaments/Bauble.jsx'
import { ETCH_FOR } from './ornaments/etchings.jsx'
import { Bow, DashCharm, Globe, Medallion, Pinecone, Stethoscope } from './ornaments/Charms.jsx'

// The home page's Christmas tree, in its own band under the hero: a fir drawn
// bough by bough (treeShape.js), strung with warm lights that glow onto the
// needles and flicker each at its own pace, topped with a brass star, and hung
// with ornaments that belong to the society: the anniversary medallion, a
// bauble for each standing committee in its own colour, IFMSA's globe, a
// stethoscope and a small Dash, among plain glass, gold, pinecones and bows.
//
// A pointer over an ornament (or a tap) sets it swinging like a pendulum and
// names it; a click on the star sends a wave of brightness down the lights.
// The tree is decoration: it is one image to a screen reader, and nothing in
// it is in the tab order.

const SWING = { stiffness: 34, damping: 1.7 }
const TONES = ['#0F291E', '#163A2A', '#1B4332']

const byAbbr = Object.fromEntries(committees.map((c) => [c.abbr, c]))
const committee = (abbr, x, y) => ({
  kind: 'bauble',
  x,
  y,
  r: 11.5,
  colour: byAbbr[abbr]?.color || '#888',
  etch: ETCH_FOR[abbr],
  label: `${abbr} · ${byAbbr[abbr]?.name || ''}`,
})

// Where each ornament hangs, in the drawing's own units (400 by 560).
const ORNAMENTS = [
  { kind: 'bow', x: 186, y: 122 },
  { kind: 'bauble', x: 226, y: 158, r: 8.5, colour: '#C9A24D', style: 'brushed' },
  { kind: 'bauble', x: 166, y: 176, r: 8.5, colour: '#D5E3EA', style: 'frost' },
  { kind: 'medallion', x: 200, y: 208, label: '{years} years of AUSSS' },
  committee('SCOPE', 150, 262),
  committee('SCORE', 250, 258),
  { kind: 'globe', x: 203, y: 290, label: 'IFMSA-Egypt' },
  committee('SCOME', 120, 322),
  committee('SCORP', 281, 320),
  { kind: 'pinecone', x: 162, y: 336 },
  committee('SCOPH', 176, 388),
  committee('SCORA', 236, 384),
  { kind: 'bauble', x: 104, y: 384, r: 9, colour: '#C9A24D', style: 'brushed' },
  { kind: 'bauble', x: 302, y: 388, r: 9, colour: '#D5E3EA', style: 'frost' },
  { kind: 'stethoscope', x: 88, y: 432, label: 'Life savers, change makers' },
  { kind: 'dash', x: 314, y: 436, label: 'Dash, our mascot' },
  { kind: 'pinecone', x: 262, y: 444 },
  { kind: 'bow', x: 140, y: 446 },
  { kind: 'bauble', x: 206, y: 448, r: 9.5, colour: '#8B2635' },
  { kind: 'bauble', x: 52, y: 470, r: 8, colour: '#D5E3EA', style: 'frost' },
  { kind: 'bauble', x: 350, y: 472, r: 8, colour: '#C9A24D', style: 'brushed' },
]

function Ornament({ o, years }) {
  switch (o.kind) {
    case 'bauble':
      return <Bauble colour={o.colour} r={o.r} etch={o.etch} kind={o.style} />
    case 'medallion':
      return <Medallion text={years} />
    case 'globe':
      return <Globe />
    case 'stethoscope':
      return <Stethoscope />
    case 'pinecone':
      return <Pinecone />
    case 'bow':
      return <Bow />
    case 'dash':
      return <DashCharm />
    default:
      return null
  }
}

export default function Tree() {
  const { years } = useTermVars()
  const [tip, setTip] = useState(null)
  const swingRefs = useRef([])
  const lightRefs = useRef([])
  const haloRefs = useRef([])
  const boxRef = useRef(null)
  const sim = useRef({ swings: ORNAMENTS.map(() => ({ x: 0, v: 0 })), raf: 0, last: 0, wave: null, seen: false })
  const tipTimer = useRef(0)

  // One loop for the lights' flicker, the star's wave and any swinging
  // ornament. It runs only while the tree is on screen and the tab is in
  // front; with reduced motion it never starts.
  useEffect(() => {
    const s = sim.current
    if (prefersReducedMotion()) return undefined
    let t = 0
    const frame = (now) => {
      const dt = Math.min((now - s.last) / 1000, 0.05)
      s.last = now
      t += dt
      if (s.wave !== null) {
        s.wave += dt * 520
        if (s.wave > 700) s.wave = null
      }
      TREE.lights.forEach((l, i) => {
        // Two slow waves at unrelated paces: a flicker that never repeats.
        let b = 0.8 + 0.14 * Math.sin(t * l.rate + l.phase) + 0.06 * Math.sin(t * l.rate * 2.7 + l.phase * 3)
        if (s.wave !== null) b += 0.9 * Math.exp(-(((l.y - s.wave) / 46) ** 2))
        if (lightRefs.current[i]) lightRefs.current[i].style.opacity = Math.min(1, b).toFixed(3)
        if (haloRefs.current[i]) haloRefs.current[i].style.opacity = Math.min(1.6, b * 0.9).toFixed(3)
      })
      s.swings.forEach((st, i) => {
        if (st.x === 0 && st.v === 0) return
        const next = stepSpring(st, 0, SWING, dt)
        if (settled(next, 0, 0.04)) {
          st.x = 0
          st.v = 0
        } else {
          st.x = next.x
          st.v = next.v
        }
        swingRefs.current[i]?.setAttribute('transform', `rotate(${st.x.toFixed(2)})`)
      })
      s.raf = requestAnimationFrame(frame)
    }
    const sync = () => {
      const run = s.seen && !document.hidden
      if (run && !s.raf) {
        s.last = performance.now()
        s.raf = requestAnimationFrame(frame)
      } else if (!run && s.raf) {
        cancelAnimationFrame(s.raf)
        s.raf = 0
      }
    }
    const io = new IntersectionObserver(([e]) => {
      s.seen = e.isIntersecting
      sync()
    })
    io.observe(boxRef.current)
    document.addEventListener('visibilitychange', sync)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', sync)
      cancelAnimationFrame(s.raf)
      s.raf = 0
    }
  }, [])

  useEffect(() => () => clearTimeout(tipTimer.current), [])

  const nudge = (i, e) => {
    const st = sim.current.swings[i]
    const dir = e?.movementX ? Math.sign(e.movementX) : i % 2 ? 1 : -1
    if (Math.abs(st.v) < 40) st.v += dir * 85
  }
  const show = (i, lasting) => {
    clearTimeout(tipTimer.current)
    if (ORNAMENTS[i].label) setTip(i)
    if (!lasting) tipTimer.current = setTimeout(() => setTip(null), 2600)
  }
  const hide = () => {
    clearTimeout(tipTimer.current)
    setTip(null)
  }

  const tipped = tip === null ? null : ORNAMENTS[tip]

  return (
    <div ref={boxRef} className="hol-tree" role="img" aria-label="A Christmas tree hung with ornaments for AUSSS, its committees and IFMSA">
      <svg viewBox="0 18 400 546" aria-hidden="true" focusable="false">
        <defs>
          {TONES.map((c, i) => (
            <linearGradient key={c} id={`ht-tone${i}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#081A12" />
              <stop offset="0.45" stopColor={c} />
              <stop offset="1" stopColor={i === 2 ? '#2A6348' : '#225640'} />
            </linearGradient>
          ))}
          <radialGradient id="ht-halo">
            <stop offset="0" stopColor="#FFE8B6" stopOpacity="0.75" />
            <stop offset="0.3" stopColor="#F5B041" stopOpacity="0.32" />
            <stop offset="1" stopColor="#F5B041" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ht-starhalo">
            <stop offset="0" stopColor="#FFF3CF" stopOpacity="0.9" />
            <stop offset="0.35" stopColor="#F5B041" stopOpacity="0.3" />
            <stop offset="1" stopColor="#F5B041" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ht-floor">
            <stop offset="0" stopColor="#000" stopOpacity="0.34" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ht-warm">
            <stop offset="0" stopColor="#F5B041" stopOpacity="0.2" />
            <stop offset="1" stopColor="#F5B041" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ht-basket" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#6E5230" />
            <stop offset="0.35" stopColor="#B8935A" />
            <stop offset="0.6" stopColor="#A17C48" />
            <stop offset="1" stopColor="#5E4526" />
          </linearGradient>
          <pattern id="ht-weave" width="10" height="8" patternUnits="userSpaceOnUse">
            <rect width="4.4" height="3.2" x="0.3" y="0.4" rx="1" fill="#000" opacity="0.16" />
            <rect width="4.4" height="3.2" x="5.3" y="4.4" rx="1" fill="#000" opacity="0.16" />
            <rect width="4.4" height="1" x="5.3" y="0.6" rx="0.5" fill="#fff" opacity="0.14" />
            <rect width="4.4" height="1" x="0.3" y="4.6" rx="0.5" fill="#fff" opacity="0.14" />
          </pattern>
          <linearGradient id="ht-star" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#FFF3CF" />
            <stop offset="0.5" stopColor="#D9B45C" />
            <stop offset="1" stopColor="#8A6A22" />
          </linearGradient>
        </defs>

        {/* The floor: a soft shadow, and the lights' warmth pooled on it. */}
        <ellipse cx="200" cy="548" rx="170" ry="13" fill="url(#ht-floor)" />
        <ellipse cx="200" cy="546" rx="130" ry="9" fill="url(#ht-warm)" />
        {/* Trunk and a woven basket for a stand. */}
        <rect x="190" y="466" width="20" height="40" fill="#3E2A18" />
        <rect x="190" y="466" width="6" height="40" fill="#6B4A2A" opacity="0.6" />
        <path d="M148 498H252L241 546H159Z" fill="url(#ht-basket)" />
        <path d="M148 498H252L241 546H159Z" fill="url(#ht-weave)" />
        <rect x="144" y="493" width="112" height="9" rx="4.5" fill="#B8935A" />
        <rect x="144" y="493" width="112" height="3" rx="1.5" fill="#E4C48E" opacity="0.7" />
        <rect x="144" y="499" width="112" height="3" rx="1.5" fill="#4A3418" opacity="0.4" />

        {/* The boughs, lowest tier first, each with its string of lights; the
            tier above then hangs over part of the string, so the lights run in
            and out of the tree. */}
        {TREE.tiers
          .map((tier, t) => (
            <g key={t}>
              {tier.tufts.map((tuft) => (
                <path key={tuft.d} d={tuft.d} fill={`url(#ht-tone${tuft.tone})`} />
              ))}
              <path d={tier.needles} fill="none" stroke="#2E6E51" strokeWidth="0.9" strokeLinecap="round" opacity="0.85" />
              <path d={tier.glints} fill="none" stroke="#69A586" strokeWidth="0.7" strokeLinecap="round" opacity="0.6" />
              {tier.wire && <path d={tier.wire} fill="none" stroke="#06140E" strokeWidth="0.9" opacity="0.8" />}
              {TREE.lights.map((l, i) =>
                l.tier === t ? (
                  <g key={i} ref={(el) => (lightRefs.current[i] = el)}>
                    <rect x={l.x - 1.1} y={l.y - 3.4} width="2.2" height="2.6" rx="0.5" fill="#0B2018" />
                    <ellipse cx={l.x} cy={l.y + 1} rx="2" ry="2.8" fill="#FFE8B6" />
                    <ellipse cx={l.x - 0.3} cy={l.y + 0.6} rx="0.9" ry="1.5" fill="#FFFDF4" />
                  </g>
                ) : null,
              )}
            </g>
          ))
          .reverse()}

        {/* Each bulb's pool of light on the needles around it. */}
        <g style={{ mixBlendMode: 'screen' }}>
          {TREE.lights.map((l, i) => (
            <circle key={i} ref={(el) => (haloRefs.current[i] = el)} cx={l.x} cy={l.y + 1} r="19" fill="url(#ht-halo)" />
          ))}
        </g>

        {ORNAMENTS.map((o, i) => (
          <g key={i} transform={`translate(${o.x} ${o.y})`}>
            <g
              ref={(el) => (swingRefs.current[i] = el)}
              className="hol-tree__ornament"
              onPointerEnter={(e) => {
                nudge(i, e)
                if (e.pointerType === 'mouse') show(i, true)
              }}
              onPointerLeave={(e) => e.pointerType === 'mouse' && hide()}
              onClick={(e) => {
                nudge(i, e)
                show(i, false)
              }}
            >
              <Ornament o={o} years={years} />
            </g>
          </g>
        ))}

        {/* The star: brass, each point in a lit and a shaded half. */}
        <g
          transform="translate(200 62)"
          className="hol-tree__star"
          onClick={() => {
            if (!prefersReducedMotion()) sim.current.wave = 40
          }}
        >
          <circle r="46" fill="url(#ht-starhalo)" style={{ mixBlendMode: 'screen' }} />
          <circle r="30" fill="url(#ht-starhalo)" opacity="0.6" />
          <path d="M0-26L6.6-8.6L25-8L10.6 3.6L15.6 21.4L0 11L-15.6 21.4L-10.6 3.6L-25-8L-6.6-8.6Z" fill="url(#ht-star)" />
          <path d="M0-26L0 0L6.6-8.6ZM25-8L0 0L10.6 3.6ZM15.6 21.4L0 0L0 11ZM-15.6 21.4L0 0L-10.6 3.6ZM-25-8L0 0L-6.6-8.6Z" fill="#fff" opacity="0.28" />
          <path d="M0-26L6.6-8.6L25-8L10.6 3.6L15.6 21.4L0 11L-15.6 21.4L-10.6 3.6L-25-8L-6.6-8.6Z" fill="none" stroke="#7A5B1B" strokeWidth="0.6" opacity="0.6" />
          <rect x="-2.4" y="19" width="4.8" height="9" rx="1.5" fill="#8A6A22" />
        </g>
      </svg>

      {/* The name of the ornament under the pointer, on a pane of frosted glass. */}
      <span
        className="hol-tree__tip"
        data-open={tipped ? 'true' : 'false'}
        style={tipped ? { left: `${(tipped.x / 400) * 100}%`, top: `${((tipped.y - 18) / 546) * 100}%` } : undefined}
      >
        {tipped?.label.replace('{years}', years)}
      </span>
    </div>
  )
}
