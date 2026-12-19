import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { committees, slugFor } from '../../data/society.js'
import { useTermVars } from '../../hooks/useCurrentTerm.js'
import { prefersReducedMotion } from '../../lib/motion.js'
import { settled, stepSpring } from './spring.js'
import { PIXEL_TREE } from './pixelTree.js'
import { spriteBackground, spriteStyle } from './sprite.js'

// The home page's Christmas tree, in its own band under the hero: pixel art,
// like Dash. The tree and everything on it are the society's own drawings
// (`_source/Christmas tree/`, packed by scripts/holiday/pack-pixel-tree.mjs):
// a star, coloured bulbs, a bauble for each standing committee and support
// division, the society's logo, one for the anniversary with the years on it,
// a small Dash, a doctor's things, and sweets, bells, bows and presents.
//
// The tree stands still. A pointer over an ornament (or a tap) sets it
// swinging like a pendulum and names it, and a double click (or tap) opens the
// page it belongs to; a click on the star sends a wave of
// brightness down the bulbs. It is decoration: one image to a screen reader,
// and nothing in it is in the tab order.

const SWING = { stiffness: 34, damping: 1.7 }
// Two clicks on one ornament within this are a double click. Counted here, as
// phones do not all send one for a double tap.
const DOUBLE_MS = 450
const { width: W, height: H } = PIXEL_TREE
const byAbbr = Object.fromEntries(committees.map((c) => [c.abbr, c]))

// Places are given as they measure on the drawing at 825 by 1100 and turned
// here into fractions of the trimmed tree.
const place = (vx, vy) => [(vx / 0.4709 - 162) / 1428, (vy / 0.4709 - 84) / 2202]
const hang = (sprite, vx, vy, more = {}) => {
  const [x, y] = place(vx, vy)
  return { sprite, x, y, ...more }
}
const committee = (abbr, vx, vy) => hang(abbr, vx, vy, {
    label: `${abbr} · ${byAbbr[abbr].name}`,
    to: `/committees/${slugFor(byAbbr[abbr])}`,
  })

// `to` is the page a double click opens; a few things belong to nobody and have none.
const ORNAMENTS = [
  hang('ausss', 412, 212, { label: 'AUSSS', to: '/#about' }),
  committee('SCOPE', 316, 336),
  hang('yellow', 412, 344, { label: '{years} years of AUSSS', years: true, to: '/#about' }),
  committee('SCORE', 508, 336),
  committee('SCOME', 256, 460),
  hang('dashPlush', 412, 448, { label: 'Dash, our mascot', to: '/merch' }),
  committee('SCORP', 568, 460),
  hang('cane', 196, 600, { label: 'Just a candy cane' }),
  committee('SCOPH', 318, 598),
  hang('wings', 412, 598, { label: 'IFMSA-Egypt', to: '/constitution#ifmsa-egypt' }),
  committee('SCORA', 506, 598),
  hang('stocking', 632, 598, { label: 'Dash’s stocking', to: '/merch' }),
  hang('bells', 146, 716, { label: 'Jingle bells', to: '/events' }),
  committee('PSD', 238, 724),
  committee('PNSD', 326, 728),
  hang('gingerbread', 412, 736, { label: 'Just a gingerbread man' }),
  committee('CBSD', 498, 728),
  committee('RSD', 586, 724),
  hang('bow', 676, 720, { label: 'Just a bow' }),
  hang('stethoscope', 150, 810, { label: 'Every future doctor', to: '/exchange' }),
  hang('coat', 282, 826, { label: 'Your first white coat', to: '/join' }),
  hang('kit', 548, 824, { label: 'Just a first aid kit' }),
  hang('badge', 680, 810, { label: 'Our members', to: '/members' }),
]

const BULBS = [
  [352, 196], [468, 196],
  [290, 300], [412, 318], [536, 300],
  [240, 420], [356, 440], [470, 440], [588, 420],
  [196, 556], [290, 574], [412, 580], [540, 574], [632, 556],
  [152, 676], [300, 698], [520, 698], [672, 676],
  [112, 800], [226, 826], [412, 838], [604, 826], [716, 800],
].map(([vx, vy], i) => {
  const [x, y] = place(vx, vy)
  const colour = ['Yellow', 'Red', 'Blue'][i % 3]
  return {
    x,
    y,
    sprite: `bulb${colour}`,
    glow: { Yellow: '255 214 110', Red: '255 96 86', Blue: '110 190 255' }[colour],
    // Fixed, unrelated paces: the same flicker on every visit, never in step.
    phase: (i * 2.399) % 6.283,
    rate: 0.5 + ((i * 0.618) % 1) * 0.9,
  }
})

// Presents on the skirt, each standing on its own bottom edge.
const GIFTS = [
  ['giftRed', 226, 1040],
  ['giftBlue', 596, 1044],
  ['giftGreen', 676, 1062],
].map(([sprite, vx, vy]) => {
  const [x, y] = place(vx, vy)
  return { sprite, x, y }
})
// The star is the tree's own tip: its middle is where the tree comes to a
// point, which is hidden behind it. Its foot, in the drawing's pixels.
const STAR = [516 / W, 121 / H]

// The years on the anniversary bauble, in pixels like everything else.
const DIGITS = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111',
}
function PixelNumber({ value }) {
  const chars = String(value).split('')
  return (
    <svg className="hol-ptree__years" viewBox={`0 0 ${chars.length * 4 - 1} 5`} shapeRendering="crispEdges" aria-hidden="true">
      {chars.map((ch, n) =>
        (DIGITS[ch] || '').split('').map((on, i) =>
          on === '1' ? <rect key={`${n}-${i}`} x={n * 4 + (i % 3)} y={Math.floor(i / 3)} width="1" height="1" /> : null,
        ),
      )}
    </svg>
  )
}

export default function Tree() {
  const navigate = useNavigate()
  const { years } = useTermVars()
  const lastClick = useRef({ i: -1, at: 0 })
  const boxRef = useRef(null)
  const glowRefs = useRef([])
  const swingRefs = useRef([])
  const starRef = useRef(null)
  const sim = useRef({ raf: 0, last: 0, swings: ORNAMENTS.map(() => ({ x: 0, v: 0, on: false })) })
  const [tip, setTip] = useState(null)
  // The tree dresses itself the first time it is scrolled into view.
  const [seen, setSeen] = useState(false)
  const tipTimer = useRef(0)

  useEffect(() => {
    const s = sim.current
    const still = prefersReducedMotion()
    let visible = false
    const frame = (now) => {
      s.raf = 0
      const dt = Math.min(0.05, (now - (s.last || now)) / 1000)
      s.last = now
      let moving = false
      s.swings.forEach((sw, i) => {
        if (!sw.on) return
        stepSpring(sw, 0, SWING, dt)
        const el = swingRefs.current[i]
        if (settled(sw, 0, 0.05)) {
          sw.on = false
          sw.x = 0
          sw.v = 0
        } else moving = true
        if (el) el.style.transform = `rotate(${sw.x.toFixed(2)}deg)`
      })
      if (moving && visible) s.raf = requestAnimationFrame(frame)
    }
    // Runs only while an ornament swings.
    s.kick = () => {
      if (s.raf || still) return
      s.last = 0
      s.raf = requestAnimationFrame(frame)
    }
    // The bulbs glow and fade each at its own pace. The browser runs these by
    // itself: done from here, every frame had the whole tree painted again.
    const twinkles = still
      ? []
      : BULBS.map((b, i) =>
          glowRefs.current[i].animate([{ opacity: 0.32 }, { opacity: 0.94 }], {
            duration: (Math.PI / b.rate) * 1000,
            delay: (-b.phase / b.rate) * 1000,
            direction: 'alternate',
            iterations: Infinity,
            easing: 'ease-in-out',
          }),
        )
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) setSeen(true)
      for (const a of twinkles) visible ? a.play() : a.pause()
      s.kick()
    })
    io.observe(boxRef.current)
    return () => {
      io.disconnect()
      for (const a of twinkles) a.cancel()
      cancelAnimationFrame(s.raf)
      s.raf = 0
      clearTimeout(tipTimer.current)
    }
  }, [])

  const nudge = (i, by) => {
    if (prefersReducedMotion()) return
    const sw = sim.current.swings[i]
    sw.v += by
    sw.on = true
    sim.current.kick?.()
  }
  const name = (o) => (o.label || '').replace('{years}', years)
  const show = (i) => {
    clearTimeout(tipTimer.current)
    const o = ORNAMENTS[i]
    if (o.label) setTip({ x: o.x, y: o.y, text: name(o) })
  }
  const hide = (after = 0) => {
    clearTimeout(tipTimer.current)
    tipTimer.current = setTimeout(() => setTip(null), after)
  }

  return (
    <div
      ref={boxRef}
      className={`hol-tree hol-ptree ${seen ? 'is-in' : ''}`}
      role="img"
      aria-label={`A Christmas tree hung with ornaments for ${years} years of AUSSS, its committees, its divisions and Dash`}
    >
      <img src={PIXEL_TREE.tree} width={W} height={H} alt="" decoding="async" draggable="false" />

      {BULBS.map((b, i) => (
        <span key={i} className="hol-ptree__bulb" style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, '--d': `${Math.round(350 + b.y * 800)}ms`, ...spriteStyle(b.sprite, 0.55) }}>
          <span ref={(el) => (glowRefs.current[i] = el)} className="hol-ptree__glow" style={{ '--glow': b.glow }} />
        </span>
      ))}

      {ORNAMENTS.map((o, i) => (
        <span
          key={i}
          className="hol-ptree__hang"
          style={{ left: `${o.x * 100}%`, top: `${o.y * 100}%`, '--d': `${Math.round(600 + o.y * 1000 + (i % 3) * 60)}ms`, width: spriteStyle(o.sprite).width }}
          onPointerEnter={(e) => {
            if (e.pointerType === 'touch') return
            nudge(i, e.movementX < 0 ? -90 : 90)
            show(i)
          }}
          onPointerLeave={(e) => e.pointerType !== 'touch' && hide(120)}
          onClick={() => {
            const now = performance.now()
            const twice = lastClick.current.i === i && now - lastClick.current.at < DOUBLE_MS
            lastClick.current = { i, at: now }
            if (twice && o.to) {
              navigate(o.to)
              return
            }
            nudge(i, 130)
            show(i)
            hide(2400)
          }}
        >
          <span ref={(el) => (swingRefs.current[i] = el)} className="hol-ptree__swing" style={{ ...spriteStyle(o.sprite), width: '100%' }}>
            {o.years && <PixelNumber value={years} />}
          </span>
        </span>
      ))}

      {GIFTS.map((g, i) => (
        <span key={g.sprite} className="hol-ptree__gift" style={{ left: `${g.x * 100}%`, top: `${g.y * 100}%`, '--d': `${1500 + i * 120}ms`, ...spriteStyle(g.sprite, 0.7) }} />
      ))}

      <span
        ref={starRef}
        className="hol-ptree__star"
        style={{ left: `${STAR[0] * 100}%`, top: `${STAR[1] * 100}%`, width: spriteStyle('star', 0.9).width }}
        onClick={() => {
          if (prefersReducedMotion()) return
          BULBS.forEach((b, n) =>
            glowRefs.current[n]?.animate([{ offset: 0.5, opacity: 1 }], { duration: 360, delay: b.y * 900, easing: 'ease-in-out' }),
          )
          // A hop in four steps, as a sprite would do it.
          starRef.current?.animate?.(
            [
              { transform: 'translate(-50%, -100%)' },
              { transform: 'translate(-50%, -112%) scale(1.12)' },
              { transform: 'translate(-50%, -100%)' },
            ],
            { duration: 420, easing: 'steps(4, end)' },
          )
        }}
      >
        <span className="hol-ptree__star-art" style={spriteBackground('star')} />
      </span>

      <span
        className="hol-tree__tip"
        data-open={tip ? 'true' : 'false'}
        style={tip ? { left: `${tip.x * 100}%`, top: `${tip.y * 100}%` } : undefined}
        aria-hidden="true"
      >
        {tip?.text}
      </span>
    </div>
  )
}
