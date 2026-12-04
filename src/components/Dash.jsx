import { useEffect, useRef } from 'react'
import './Dash.css'
import { DASH_SHEET } from '../lib/dashSheet.js'
import {
  crispScale,
  idleFor,
  napFor,
  napsNext,
  pawAt,
  pickPrompt,
  pickWaypoint,
  placeBubble,
  rowFor,
  between,
} from '../lib/dashBrain.js'
import { setDashHidden } from '../lib/dash.js'

// Dash, the society's alligator, roaming the public pages. He walks to a spot
// on the screen, stands and blinks, now and then curls up for a nap, and sets
// off again, leaving pawprints that fade behind him. Every so often he says
// something in a speech bubble; a click makes him hop and say something else.
//
// He keeps off what the reader clicks. Each walk goes to a spot, along a way,
// that has no link, button or field under it when one can be found, and while
// he does stand over one (the page scrolled under him, or nowhere was clear)
// clicks pass through him to it, and he moves off once the scrolling stops.
//
// He is a picture, not a control: the whole layer is hidden from screen
// readers and nothing in it takes the keyboard. The way to send him away that
// everyone can reach is the footer's link (DashSlot.jsx); the cross over him
// is a shortcut for a mouse. The Executive Board can turn him off for everyone
// in Site settings.
//
// A reader who asked for less motion gets him sitting still in a corner, with
// no pawprints and no hop. He still talks.
//
// One loop moves him, changes his pose and keeps the bubble on him, writing
// to the elements directly, so React renders this once. The choices (where to
// go, which row to play, where the bubble fits) are in src/lib/dashBrain.js.

// What he says on his own, every AMBIENT_EVERY_S seconds or so.
const RANDOM_PROMPTS = [
  'Not sure which committee fits you? The sorting quiz knows.',
  'SCOPE sends students on four-week clerkships abroad. I would pack snacks.',
  'SCORE does research exchanges. I mostly research naps.',
  'SCOPH is out building healthier communities. I am supervising.',
  'SCOME is shaping medical education. I am shaping this page.',
  'SCORP stands up for human rights and peace. Very brave, very calm.',
  'SCORA runs peer education on sexual and reproductive health and rights.',
  'Have you read the AUSSS magazine? I nibbled the corner of one. Sorry.',
  'Tiny legs, big plans.',
  'I am not lost. I am exploring.',
  'Is it snack time? It feels like snack time.',
]

// What he says when he is clicked. Never the same line twice running.
const CLICK_PROMPTS = [
  'Hi! I am Dash, the AUSSS alligator.',
  'That tickles!',
  'Careful, I bite. Only snacks, though.',
  'Boop received.',
  'Want to join AUSSS? The Join page is waiting for you.',
  'Thinking of going abroad? Ask SCOPE or SCORE.',
  'Six standing committees and four support divisions. I visit them all.',
  'AUSSS is part of IFMSA-Egypt, so I am basically international.',
  'Already a member? Check it from the foot of the page.',
  'Five more minutes of walking, then a nap.',
]

const AMBIENT_EVERY_S = [20, 40]
const BUBBLE_SHOWS_MS = 4000

const { src, cols, rows, cellW, cellH } = DASH_SHEET
const ROW = Object.fromEntries(rows.map((name, i) => [name, i]))

// Poses, as columns of a row, and how many a second. The first idle pose is
// left out: it lost the tip of its tail in the drawing.
const WALK_FPS = 6
const IDLE_STEPS = [...Array(18).fill(1), 2, 3, 3, 2]
const IDLE_FPS = 8
const SLEEP_FPS = 1.5

// Speed in drawn pixels a second; the click pause; how long the page must be
// still before he leaves a link he is standing on.
const SPEED = 42
const PAUSE_MS = 1200
const SETTLED_MS = 450
const CHECK_MS = 200

// Pawprints: one every STRIDE drawn pixels, no more than MAX_PAWS at once.
const STRIDE = 13
const MAX_PAWS = 40

const CLICKABLE =
  'a[href],button,input,select,textarea,label,summary,iframe,[role="button"],[role="link"],[role="tab"],[role="switch"],[role="checkbox"]'

export default function Dash() {
  const layerRef = useRef(null)
  const moverRef = useRef(null)
  const hopRef = useRef(null)
  const spriteRef = useRef(null)
  const pawsRef = useRef(null)
  const bubbleRef = useRef(null)
  const textRef = useRef(null)
  const tailRef = useRef(null)

  useEffect(() => {
    const layer = layerRef.current
    const mover = moverRef.current
    const hop = hopRef.current
    const sprite = spriteRef.current
    const paws = pawsRef.current
    const bubble = bubbleRef.current
    const text = textRef.current
    const tail = tailRef.current
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')

    let s = 1 // CSS pixels to one drawn pixel
    let w = cellW
    let h = cellH
    let pos = { x: 0, y: 0 }
    let state = { name: 'idle' }
    let frame = 0
    let raf = 0
    let last = 0
    let hovered = false
    let yielding = false
    let scrolledAt = 0
    let nextAmbient = 0
    let bubbleUntil = 0
    let bubbleSize = null
    let lastLine = ''
    let walked = 0
    let side = 1
    let drawn = ''

    // --- Measuring the page ------------------------------------------------

    const viewW = () => document.documentElement.clientWidth
    const viewH = () => window.innerHeight

    // The header covers the top of the screen; he walks below it.
    function headerBottom() {
      const header = document.querySelector('header')
      if (!header) return 0
      const r = header.getBoundingClientRect()
      return r.bottom > 0 && r.top <= 0 ? r.bottom : 0
    }

    function bounds() {
      const top = headerBottom() + 8
      return { minX: 8, maxX: viewW() - w - 8, minY: top, maxY: viewH() - h - 8 }
    }

    function clamp(p) {
      const b = bounds()
      return {
        x: Math.max(b.minX, Math.min(p.x, Math.max(b.minX, b.maxX))),
        y: Math.max(b.minY, Math.min(p.y, Math.max(b.minY, b.maxY))),
      }
    }

    // Is there something to click under this point of the screen? The
    // topmost element there that is not part of Dash decides.
    function clickableAt(x, y) {
      if (x < 0 || y < 0 || x >= viewW() || y >= viewH()) return false
      for (const el of document.elementsFromPoint(x, y)) {
        if (layer.contains(el)) continue
        return Boolean(el.closest(CLICKABLE))
      }
      return false
    }

    // How many of nine points across his body, standing at `p`, are on
    // something to click.
    function boxHits(p) {
      let hits = 0
      for (const fy of [0.25, 0.5, 0.75]) {
        for (const fx of [0.2, 0.5, 0.8]) {
          if (clickableAt(p.x + w * fx, p.y + h * fy)) hits++
        }
      }
      return hits
    }

    // How many points along the way from `a` to `b` are on something to
    // click, a step of half his size apart.
    function pathHits(a, b) {
      const far = Math.hypot(b.x - a.x, b.y - a.y)
      const steps = Math.max(1, Math.floor(far / (Math.max(w, h) / 2)))
      let hits = 0
      for (let i = 1; i < steps; i++) {
        const t = i / steps
        if (clickableAt(a.x + (b.x - a.x) * t + w / 2, a.y + (b.y - a.y) * t + h / 2)) hits++
      }
      return hits
    }

    // --- Drawing -------------------------------------------------------------

    function setScale() {
      const want = viewW() < 768 ? 1 : 1.5
      s = crispScale(want, window.devicePixelRatio || 1)
      w = cellW * s
      h = cellH * s
      sprite.style.width = `${w}px`
      sprite.style.height = `${h}px`
      sprite.style.backgroundSize = `${cols * cellW * s}px ${rows.length * cellH * s}px`
      layer.style.setProperty('--dash-s', String(s))
      drawn = ''
    }

    function draw(row, col, flip, wobble) {
      const key = `${row},${col},${flip},${wobble},${pos.x.toFixed(1)},${pos.y.toFixed(1)}`
      if (key === drawn) return
      drawn = key
      sprite.style.backgroundPosition = `${-col * cellW * s}px ${-row * cellH * s}px`
      sprite.style.transform = `${flip ? 'scaleX(-1) ' : ''}${wobble}`
      mover.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`
      layer.dataset.row = rows[row]
    }

    function setState(next) {
      state = next
      frame = 0
      layer.dataset.state = next.name
    }

    // --- Walking, standing, napping -----------------------------------------

    function walkTo(target) {
      const dx = target.x - pos.x
      const dy = target.y - pos.y
      setState({ name: 'walk', target, ...rowFor(dx, dy) })
    }

    function setOff() {
      const target = pickWaypoint({
        from: pos,
        bounds: bounds(),
        size: { w, h },
        blocked: (to, from) => boxHits(to) * 3 + pathHits(from, to),
      })
      walkTo(target)
    }

    function stand(now) {
      setState({ name: 'idle', until: now + idleFor() })
    }

    // --- The bubble ----------------------------------------------------------

    function say(list, now) {
      lastLine = pickPrompt(list, lastLine)
      text.textContent = lastLine
      bubble.dataset.open = 'true'
      bubbleSize = { w: bubble.offsetWidth, h: bubble.offsetHeight }
      bubbleUntil = now + BUBBLE_SHOWS_MS
      placeTheBubble()
    }

    function placeTheBubble() {
      if (!bubbleSize) return
      const at = placeBubble({ x: pos.x, y: pos.y, w, h }, bubbleSize, { w: viewW(), h: viewH() }, { top: headerBottom() })
      bubble.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`
      bubble.dataset.below = at.below ? 'true' : 'false'
      tail.style.left = `${Math.round(at.tailX - 4.5)}px`
    }

    function hush() {
      bubble.dataset.open = 'false'
      bubbleSize = null
    }

    // --- Pawprints -----------------------------------------------------------

    function dropPaw(heading) {
      const feet = {
        x: pos.x + w / 2,
        y: pos.y + h / 2 + (state.row === 'walkRight' ? h * 0.3 : 0),
      }
      const spread = (state.row === 'walkRight' ? 3 : 8) * s
      const at = pawAt(feet, heading, side, spread)
      side = -side
      const paw = document.createElement('span')
      paw.className = 'dash-paw'
      paw.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0) rotate(${at.deg.toFixed(0)}deg)`
      paw.style.animationDuration = `${Math.round(between(2500, 3500))}ms`
      paw.addEventListener('animationend', () => paw.remove(), { once: true })
      paws.appendChild(paw)
      while (paws.childElementCount > MAX_PAWS) paws.firstElementChild.remove()
    }

    // --- The loop ------------------------------------------------------------

    function tick(now) {
      raf = requestAnimationFrame(tick)
      // A tab left in the background comes back with one long gap: it counts
      // as a tenth of a second, so he does not leap across the screen.
      const dt = Math.min(100, now - last)
      last = now
      frame += dt / 1000

      if (state.name === 'walk') {
        if (hovered) {
          setState({ name: 'paused', until: Infinity, resume: state.target })
        } else {
          const dx = state.target.x - pos.x
          const dy = state.target.y - pos.y
          const far = Math.hypot(dx, dy)
          const move = SPEED * s * (dt / 1000)
          if (far <= move) {
            pos = { ...state.target }
            stand(now)
          } else {
            const heading = { x: dx / far, y: dy / far }
            pos = { x: pos.x + heading.x * move, y: pos.y + heading.y * move }
            walked += move
            if (walked >= STRIDE * s) {
              walked = 0
              dropPaw(heading)
            }
          }
        }
      } else if (state.name === 'paused') {
        if (!hovered && state.until === Infinity) state.until = now + 300
        if (now >= state.until) walkTo(state.resume)
      } else if (state.name === 'idle') {
        if (now >= state.until && !hovered) {
          if (napsNext()) setState({ name: 'sleep', until: now + napFor() })
          else setOff()
        }
      } else if (state.name === 'sleep') {
        if (now >= state.until) stand(now)
      }

      if (state.name === 'walk') {
        const step = Math.floor(frame * WALK_FPS) % cols
        // The walking poses differ little: a sway (up and down the screen)
        // or a bob (across it) makes the steps read.
        const wobble =
          state.row === 'walkRight'
            ? `translateY(${step % 2 ? -s : 0}px)`
            : `rotate(${step % 2 ? 3 : -3}deg)`
        draw(ROW[state.row], step, state.flip, wobble)
      } else if (state.name === 'sleep') {
        draw(ROW.sleep, Math.floor(frame * SLEEP_FPS) % cols, false, '')
      } else if (state.name === 'parked') {
        draw(ROW.idle, 1, false, '')
      } else {
        draw(ROW.idle, IDLE_STEPS[Math.floor(frame * IDLE_FPS) % IDLE_STEPS.length], false, '')
      }

      if (now >= nextAmbient) {
        nextAmbient = now + between(AMBIENT_EVERY_S[0], AMBIENT_EVERY_S[1]) * 1000
        if (state.name !== 'sleep' && !yielding && !bubbleSize) say(RANDOM_PROMPTS, now)
      }
      if (bubbleSize) {
        if (now >= bubbleUntil) hush()
        else placeTheBubble()
      }
    }

    // Every CHECK_MS: is he standing on something to click? Then clicks go
    // through him, and once the page has stopped scrolling he moves off it.
    function check() {
      const over = boxHits(pos) > 0
      if (over !== yielding) {
        yielding = over
        layer.dataset.yield = over ? 'true' : 'false'
      }
      if (!over || performance.now() - scrolledAt < SETTLED_MS) return
      if (state.name === 'idle' || state.name === 'sleep') {
        setOff()
      } else if (state.name === 'parked') {
        park()
      } else if (state.name === 'walk' && boxHits(state.target) > 0) {
        setOff()
      }
    }

    // --- Starting, and the reader's settings ----------------------------------

    // Sitting still in the clearer of the two bottom corners.
    function park() {
      const b = bounds()
      const corners = [
        { x: b.minX, y: Math.max(b.minY, b.maxY) },
        { x: Math.max(b.minX, b.maxX), y: Math.max(b.minY, b.maxY) },
      ]
      pos = boxHits(corners[0]) <= boxHits(corners[1]) ? corners[0] : corners[1]
      setState({ name: 'parked' })
      drawn = ''
    }

    function begin() {
      setScale()
      paws.replaceChildren()
      hush()
      const now = performance.now()
      nextAmbient = now + between(6, 12) * 1000
      if (still.matches) {
        park()
      } else {
        // He walks in from beyond the left edge.
        const b = bounds()
        pos = { x: -w, y: b.minY + Math.random() * Math.max(0, b.maxY - b.minY) }
        setOff()
      }
      last = now
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(tick)
    }

    function onResize() {
      setScale()
      if (state.name === 'parked') return park()
      pos = clamp(pos)
      if (state.name === 'walk') walkTo(clamp(state.target))
      if (state.name === 'paused') state.resume = clamp(state.resume)
    }

    function onScroll() {
      scrolledAt = performance.now()
    }

    // A mouse over him stops him, so the cross can be reached. A finger
    // passes over him too, but does not stay.
    function onEnter(e) {
      if (e.pointerType === 'mouse') hovered = true
    }
    function onLeave() {
      hovered = false
    }

    function onClick() {
      const now = performance.now()
      if (state.name === 'sleep') {
        stand(now)
      } else if (state.name === 'walk') {
        setState({ name: 'paused', until: now + PAUSE_MS, resume: state.target })
      } else if (state.name === 'paused') {
        state.until = Math.max(state.until, now + PAUSE_MS)
      }
      if (!still.matches) {
        hop.classList.remove('is-hopping')
        void hop.offsetWidth // start the hop again if he is mid-hop
        hop.classList.add('is-hopping')
      }
      say(CLICK_PROMPTS, now)
    }
    function onHopEnd() {
      hop.classList.remove('is-hopping')
    }

    // The sheet is fetched only now, once the page itself is up, and he shows
    // when it has arrived.
    let gone = false
    let timer = 0
    const sheet = new Image()
    sheet.onload = () => {
      if (gone) return
      sprite.style.backgroundImage = `url(${src})`
      layer.dataset.ready = 'true'
      begin()
      timer = window.setInterval(check, CHECK_MS)
    }
    sheet.src = src

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    still.addEventListener('change', begin)
    mover.addEventListener('pointerenter', onEnter)
    mover.addEventListener('pointerleave', onLeave)
    sprite.addEventListener('click', onClick)
    hop.addEventListener('animationend', onHopEnd)

    return () => {
      gone = true
      cancelAnimationFrame(raf)
      window.clearInterval(timer)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      still.removeEventListener('change', begin)
      mover.removeEventListener('pointerenter', onEnter)
      mover.removeEventListener('pointerleave', onLeave)
      sprite.removeEventListener('click', onClick)
      hop.removeEventListener('animationend', onHopEnd)
    }
  }, [])

  return (
    <div ref={layerRef} className="dash-layer" aria-hidden="true" data-ready="false" data-yield="false">
      <div ref={pawsRef} className="dash-paws" />
      <div ref={moverRef} className="dash-mover">
        <div ref={hopRef} className="dash-hop">
          <div ref={spriteRef} className="dash-sprite" />
        </div>
        <button
          type="button"
          tabIndex={-1}
          title="Hide Dash"
          onClick={() => setDashHidden(true)}
          className="dash-hide grid h-6 w-6 place-items-center rounded-full border border-line/20 bg-page text-ink shadow-md hover:bg-sunk"
        >
          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <div ref={bubbleRef} className="dash-bubble" data-open="false" data-below="false">
        <span ref={textRef} />
        <span ref={tailRef} className="dash-tail" />
      </div>
    </div>
  )
}
