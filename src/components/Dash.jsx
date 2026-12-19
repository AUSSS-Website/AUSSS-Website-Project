import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { holidayActive, onHolidayChange } from '../lib/holiday.js'
import { DASH_CHRISTMAS } from './christmas/dashChristmasSheet.js'
import { ground } from './christmas/drift.js'
import './Dash.css'
import { DASH_SHEET } from '../lib/dashSheet.js'
import {
  crispScale,
  dozesOff,
  eightWayLegs,
  idleFor,
  moveFor,
  movePose,
  pickRest,
  feetOnScreen,
  napSpot,
  pickPrompt,
  squeezeSpot,
  treeSpot,
  pickWaypoint,
  placeBubble,
  rowFor,
  runRate,
  LEAP_HIGH,
  snowGame,
  snowPose,
  between,
} from '../lib/dashBrain.js'
import { dashMode, setDashNapping } from '../lib/dash.js'
import { promptsFor } from '../lib/dashPages.js'

// Dash, the society's alligator, roaming the public pages. He walks to a spot
// on the screen, stands and blinks, and sets off again, always along one of
// the eight ways he has poses for. When nobody has used the page for half a
// minute he curls up and sleeps where he is, until someone does. He goes on, leaving pawprints that fade behind him. While the page scrolls he
// runs on the spot, down the page or up it, his legs keeping pace with the
// scroll; his pawprints stay on the page and stream away behind him at its
// speed. When the scrolling stops he goes back to what he was doing. Every so often he says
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

// What he says. A line about something on the site names its page in `to`:
// a click on the bubble then goes there. A line without one is only said.

// On his own, every AMBIENT_EVERY_S seconds or so.
const RANDOM_PROMPTS = [
  { text: 'Not sure which committee fits you? The sorting quiz knows.', to: '/sorting' },
  { text: 'SCOPE sends students on four-week clerkships abroad. I would pack snacks.', to: '/committees/scope' },
  { text: 'SCORE does research exchanges. I mostly research naps.', to: '/committees/score' },
  { text: 'SCOPH is out building healthier communities. I am supervising.', to: '/committees/scoph' },
  { text: 'SCOME is shaping medical education. I am shaping this page.', to: '/committees/scome' },
  { text: 'SCORP stands up for human rights and peace. Very brave, very calm.', to: '/committees/scorp' },
  { text: 'SCORA runs peer education on sexual and reproductive health and rights.', to: '/committees/scora' },
  { text: 'Have you read the AUSSS magazine? I nibbled the corner of one. Sorry.', to: '/magazine' },
  { text: 'Tiny legs, big plans.' },
  { text: 'Psst: press and drag me somewhere and I will walk there. Ideally towards treats.' },
  { text: 'I am not lost. I am exploring.' },
  { text: 'Is it snack time? It feels like snack time.' },
]

// When he is clicked. Never the same line twice running.
const CLICK_PROMPTS = [
  { text: 'Hi! I am Dash, the AUSSS alligator.' },
  { text: 'That tickles!' },
  { text: 'Careful, I bite. Only snacks, though.' },
  { text: 'Boop received.' },
  { text: 'Psst: press and drag me somewhere and I will walk there. Ideally towards treats.' },
  { text: 'Want to join AUSSS? The Join page is waiting for you.', to: '/join' },
  { text: 'Thinking of going abroad? Ask SCOPE or SCORE.', to: '/exchange' },
  { text: 'Six standing committees and four support divisions. I visit them all.', to: '/#officials' },
  { text: 'AUSSS is part of IFMSA-Egypt, so I am basically international.', to: '/ifmsa' },
  { text: 'Already a member? Check it here.', to: '/members' },
  { text: 'Five more minutes of walking, then a nap.' },
]

// As the page starts to scroll under him (one time in RUN_TALKS).
const RUN_PROMPTS = [
  { text: 'Wait for me!' },
  { text: 'Zoom!' },
  { text: 'Tiny legs, full speed.' },
  { text: 'Where are we going?' },
]
const RUN_TALKS = 4
// Once he has caught up after a scroll fast enough to leave him far behind
// (SLOW_AFTER of the most he can fall back), he says so.
const SLOW_PROMPTS = [
  { text: 'Slow down! My legs are tiny.' },
  { text: 'Phew. You scroll fast.' },
  { text: 'Wait up next time!' },
  { text: 'Made it. Barely.' },
  { text: 'Is there a fire? Slow down!' },
]
const SLOW_AFTER = 0.6
// Scrolling fast, he falls behind: shifted back up the screen (or down it,
// scrolling up) by LAG_PER_SPEED seconds' worth of the scroll, at most
// LAG_MOST of the screen's height, easing there and back over LAG_EASE_MS.
// When the scroll slows he runs to catch up, and only then stops running.
const LAG_PER_SPEED = 0.12
const LAG_MOST = 0.28
const LAG_EASE_MS = 160

// When someone drags out a spot for him to walk to.
const SENT_PROMPTS = [{ text: 'On my way!' }, { text: 'There? Okay.' }, { text: 'Coming!' }, { text: 'Tiny legs, big journey.' }]
// How far the pointer moves (CSS pixels) before a press on him is a drag,
// and how long he stays on a spot he was sent to.
const DRAG_FROM = 6
const SENT_STAYS_MS = 6000

// Sent to bed by the cross over him.
const BED_PROMPTS = [
  { text: 'Nap time. Click me to wake me up.' },
  { text: 'Off to bed. I will be in the header.' },
  { text: 'Fine, a little nap. Wake me any time.' },
]
const TREE_BED_PROMPTS = [
  { text: 'Nap time. Click me to wake me up.' },
  { text: 'Off to bed. I will be under the tree.' },
  { text: 'I am only guarding the presents.' },
]
// Woken from his nap.
const WAKE_PROMPTS = [
  { text: 'I am up! I am up!' },
  { text: 'Was I snoring?' },
  { text: 'Five more minutes... fine.' },
  { text: 'Good nap. Where were we?' },
]

// Off to play in the snowbank under the Christmas tree.
const SNOW_PROMPTS = [
  { text: 'Snow! Snow! Snow!' },
  { text: 'Alligators are not built for this. Watch me anyway.' },
  { text: 'Cannonball!' },
  { text: 'Run your hand through it. It flies everywhere.' },
  { text: 'It is in my jumper. Worth it.' },
]
// The first walk he takes with the bank in sight is to it, and then this share of
// them. When the reader plays in it he goes at once, at a run: this many times his
// walking pace, his legs not quite so many.
const SNOW_SHARE = 0.4
const SNOW_HURRY = 5
const SNOW_LEGS = 2.5
const KICK_EVERY_S = 0.07

const AMBIENT_EVERY_S = [20, 40]
// A page's own lines (src/lib/dashPages.js): the first comes this long after
// the page opens, and after that this share of his ambient lines are about it.
const PAGE_LINE_AFTER_S = [3, 6]
const PAGE_LINE_SHARE = 0.6
const BUBBLE_SHOWS_MS = 4000

const { cols, poses, rows, cellW, cellH } = DASH_SHEET
// What he wears: his scarf, or under the winter holiday theme a hat and jumper, a
// sheet with the same cell and the same first rows. He sits, plays and jumps only
// in the scarf: those rows are not drawn in the other clothes.
const outfit = () => (holidayActive() ? DASH_CHRISTMAS : DASH_SHEET)
const ROW = Object.fromEntries(rows.map((name, i) => [name, i]))

// Poses, as columns of a row, and how many a second. The blink row: 1 is eyes
// open, 2 half shut, 3 shut.
const WALK_FPS = 14 // eight poses a stride, so a stride a little over half a second
const IDLE_STEPS = [...Array(18).fill(1), 2, 3, 3, 2]
const IDLE_FPS = 8
const WAG_FPS = 14 // standing, his tail wags at the pace it does as he walks
const SLEEP_FPS = 1.5

// Speed in drawn pixels a second; the click pause; how long the page must be
// still before he leaves a link he is standing on.
const SPEED = 42
const PAUSE_MS = 1200
const BED_HURRY = 3
// In bed he fills up to this much of the header bar's height.
const BED_FILL = 0.92
const SETTLED_MS = 450
// To and from his bed under the Christmas tree he fades out and in again there
// (Dash.css has the same length). Sent by the cross, he says so first.
const FADE_MS = 450
const FADE_SAYS_MS = 1300
// A jump: how high, and how far forward when there is room, in drawn pixels.
const JUMP_HIGH = 12
const JUMP_FAR = 34
const CHECK_MS = 200

// Pawprints: one where each foot touches the ground (the sprite script
// records where that is in every walking pose), no more than MAX_PAWS at once.
const MAX_PAWS = 60

// He runs while the page has scrolled in the last RUN_HOLD_MS at more than
// RUN_MIN CSS pixels a second.
const RUN_HOLD_MS = 180
const RUN_MIN = 40

const CLICKABLE =
  'a[href],button,input,select,textarea,label,summary,iframe,[role="button"],[role="link"],[role="tab"],[role="switch"],[role="checkbox"]'

export default function Dash() {
  const navigate = useNavigate()
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate
  const layerRef = useRef(null)
  const moverRef = useRef(null)
  const hopRef = useRef(null)
  const spriteRef = useRef(null)
  const pawsRef = useRef(null)
  const bubbleRef = useRef(null)
  const textRef = useRef(null)
  const tailRef = useRef(null)
  const markRef = useRef(null)
  // Set by the effect below: brings him in afresh from a side of the screen.
  const enterRef = useRef(null)
  // Set by the effect below: the cross over him sends him to bed.
  const goToBedRef = useRef(null)
  const { pathname } = useLocation()
  const shownPath = useRef(pathname)
  // Read by the effect below, which runs once: the page he is on now.
  const pathRef = useRef(pathname)
  pathRef.current = pathname

  useEffect(() => {
    const layer = layerRef.current
    const mover = moverRef.current
    const hop = hopRef.current
    const sprite = spriteRef.current
    const paws = pawsRef.current
    const bubble = bubbleRef.current
    const text = textRef.current
    const tail = tailRef.current
    const mark = markRef.current
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')

    let wearing = DASH_SHEET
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
    // The next ambient line is about the page (true just after a page opens).
    let pageLineNext = true
    let bubbleUntil = 0
    let bubbleSize = null
    let lastLine = null
    let link = ''
    let onBubble = false
    let heading = { x: 1, y: 0 }
    let lastStep = -1
    let runPhase = 0
    let activeAt = performance.now()
    // A walk someone sent him on: the legs still to go after this one, and
    // whether he is on such a walk (it then goes over buttons if it must).
    let route = []
    // How much of the spot he is heading for (or standing on) was on
    // something to click when he chose it. Where the whole screen is links
    // (cards on a phone), the best spot is still on one: he only looks again
    // if it has got worse since, or he would turn to a new spot every check.
    let chosenHits = 0
    let sent = false
    let press = null // where a press on him began, until it ends
    let dragging = false
    let dragged = false
    // The scroll: how fast (CSS pixels a second, smoothed; down is positive)
    // and where it was, and where it was when the pawprints were last cleared.
    // The prints sit on the page: their layer is moved by however far the
    // page has scrolled since then.
    let scrollV = 0
    let lastScrollY = window.scrollY
    let lastScrollT = 0
    let pawBase = window.scrollY
    let shifted = 0
    let drawn = ''
    let lag = 0 // how far behind he has fallen, in CSS pixels down the screen
    // Sent to bed (the cross over him): on his way to the header (or the
    // Christmas tree, see underTree), and then
    // asleep there ('nap') until someone clicks him.
    let bedward = false
    // In bed, how much smaller than his usual bed size he is, so that he fits
    // the bar on a phone (bedSpot sets it; 1 everywhere else).
    let bedShrink = 1
    let bedFull = 1 // his usual bed scale, before bedShrink
    // His bed is under the Christmas tree: on the home page, with the holiday
    // theme on. Asleep there, `pos` is measured from the top of the page.
    let underTree = false
    // The theme was switched on this page: his bed may move, and he fades over to it.
    let bedMoves = false
    // He plays in the snowbank of his own accord or because the reader's hand in it
    // has called him, and keeps at it for as long as the bank is in sight: the last
    // touch he has seen, whether he was called, whether he is still keen, whether he
    // is on his way, and whether he has played yet.
    let touchSeen = -Infinity
    let called = false
    let hasPlayed = false
    let keen = false
    let toSnow = false
    let hidden = 0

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

    // In bed he is drawn small enough to fit the header bar. A change of size
    // keeps his middle where it was.
    function setScale() {
      const small = (bedward || state.name === 'nap') && !underTree
      const roaming = viewW() < 768 ? 1 : 1.5
      const before = { w, h }
      const dpr = window.devicePixelRatio || 1
      if (small) {
        // As big as he is on the page, or as fits the bar's height, rounded
        // down (not to the nearest) to whole screen pixels so he still fits.
        const barH = document.querySelector('header nav')?.getBoundingClientRect().height || 96
        const fits = Math.min(roaming, (barH * BED_FILL) / cellH)
        // Never under one CSS pixel a drawn pixel while that fits: on a
        // screen of 1.25 that would make him tiny for the sake of sharpness.
        bedFull = Math.max(Math.max(1, Math.floor(fits * dpr)) / dpr, fits >= 1 ? 1 : 0)
        s = bedFull * bedShrink
      } else {
        s = crispScale(roaming, dpr)
      }
      w = cellW * s
      h = cellH * s
      sprite.style.width = `${w}px`
      sprite.style.height = `${h}px`
      sprite.style.backgroundSize = `${cols * cellW * s}px ${wearing.rows.length * cellH * s}px`
      layer.style.setProperty('--dash-s', String(s))
      pos = { x: pos.x + (before.w - w) / 2, y: pos.y + (before.h - h) / 2 }
      drawn = ''
    }

    // Where he is drawn: his place, less however far he has fallen behind.
    function shown() {
      return { x: pos.x, y: pos.y + lag }
    }

    // `under`: how many drawn pixels of his cell's lower edge the snow hides.
    function draw(row, col, flip, wobble, under = 0) {
      if (under !== hidden) {
        hidden = under
        hop.style.clipPath = under ? `inset(-100% -100% ${under * s}px)` : ''
      }
      const at = shown()
      const key = `${row},${col},${flip},${wobble},${at.x.toFixed(1)},${at.y.toFixed(1)}`
      if (key === drawn) return
      drawn = key
      sprite.style.backgroundPosition = `${-col * cellW * s}px ${-row * cellH * s}px`
      sprite.style.transform = `${flip ? 'scaleX(-1) ' : ''}${wobble}`
      mover.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`
      layer.dataset.row = rows[row]
    }

    // The first sleeping pose is the moment he drops off; after it he sleeps on
    // through the other three.
    function asleepPose() {
      const at = Math.floor(frame * SLEEP_FPS)
      return at < 1 ? 0 : 1 + ((at - 1) % (poses.sleep - 1))
    }

    function setState(next) {
      // Leaving a run before he has caught up, he stays where he is drawn.
      if (next.name !== 'run' && lag) {
        pos = clamp({ x: pos.x, y: pos.y + lag })
        lag = 0
      }
      state = next
      frame = 0
      lastStep = -1
      layer.dataset.state = next.name
    }

    // --- Walking, standing, napping -----------------------------------------

    function walkTo(target) {
      const dx = target.x - pos.x
      const dy = target.y - pos.y
      setState({ name: 'walk', target, ...rowFor(dx, dy) })
    }

    function setOff() {
      route = []
      sent = false
      toSnow = false
      hideMark()
      if (!still.matches && (!hasPlayed || Math.random() < SNOW_SHARE)) {
        called = false
        if (goPlay()) return
      }
      const target = pickWaypoint({
        from: pos,
        bounds: bounds(),
        size: { w, h },
        blocked: (to, from) => boxHits(to) * 3 + pathHits(from, to),
      })
      chosenHits = boxHits(target)
      walkTo(target)
    }

    // Where the top of the snowbank is on the screen under him, standing at `x`, or
    // null when there is none, or not all of it can be seen.
    function snowLine(x) {
      const bank = ground.now
      if (!bank || still.matches) return null
      const box = bank.el.getBoundingClientRect()
      if (box.bottom > viewH() + 4 || box.top < headerBottom() + h) return null
      const tops = [0.3, 0.4, 0.5, 0.6, 0.7].map((k) => bank.top(x + w * k - box.left))
      return box.bottom - tops.reduce((sum, t) => sum + t, 0) / tops.length
    }

    // Whether he wants to be in the snow now.
    function minds() {
      const bank = ground.now
      if (!bank || still.matches) {
        keen = false
      } else if (bank.touchedAt > touchSeen) {
        touchSeen = bank.touchedAt
        keen = true
        called = true
      } else if (keen) {
        const box = bank.el.getBoundingClientRect()
        if (box.bottom <= headerBottom() || box.top >= viewH()) keen = false
      }
      return keen
    }

    // Off to the bank: straight to it, or, called, to this side of the hand in it.
    // False when there is none he can get to.
    function goPlay() {
      const b = bounds()
      const hand = ground.now?.touchedX
      const beside = called ? hand - w / 2 + (pos.x + w / 2 < hand ? -w : w) : pos.x
      const x = Math.max(b.minX, Math.min(beside, b.maxX))
      const line = snowLine(x)
      if (line === null) return false
      keen = true
      sent = false
      hideMark()
      const legs = eightWayLegs(pos, { x, y: line - 52 * s })
      route = legs.slice(1)
      chosenHits = Infinity // he goes there whatever is in the way
      walkTo(legs[0])
      toSnow = true
      return true
    }

    function play(now) {
      toSnow = false
      const line = snowLine(pos.x)
      // The page may have moved since he set out.
      if (line === null || Math.abs(line - 52 * s - pos.y) > 40 * s) return rest(now)
      hasPlayed = true
      newGame()
      say(SNOW_PROMPTS, now)
    }

    function newGame() {
      const b = bounds()
      setState({ name: 'snow', game: snowGame({ x: pos.x, min: b.minX, max: b.maxX, s }), at: -1, kicked: 0 })
    }

    // One frame of it: where he is, and what he does to the snow. False when it
    // is over.
    function playOn() {
      const pose = snowPose(state.game, frame)
      const line = snowLine(pose.x)
      if (line === null || pose.done) return false
      pos = { x: pose.x, y: line - (pose.foot - pose.sink) * s }
      heading = { x: pose.way, y: 0 }
      const bank = ground.now
      const mid = pose.x + w / 2 - bank.el.getBoundingClientRect().left
      if (pose.i !== state.at) {
        // Down from a leap, he goes in with a thump.
        if (state.game[state.at]?.act === 'leap') bank.plough(mid, 24 * s, 0, 200)
        state.at = pose.i
      }
      if (frame - state.kicked > KICK_EVERY_S && pose.act !== 'leap') {
        state.kicked = frame
        if (pose.act === 'run') bank.plough(mid - pose.way * 20 * s, 7 * s, -pose.way * 60, 90)
        else if (pose.act === 'roll') bank.plough(mid + pose.way * 10 * s, 10 * s, pose.way * 45, 80)
        else bank.puff(mid + (Math.random() * 2 - 1) * 18 * s, bank.top(mid) + (10 + Math.random() * 25) * s, 4)
      }
      const move = pose.turn ? `rotate(${pose.turn}deg)` : pose.rise ? `translateY(${-Math.round(pose.rise * LEAP_HIGH) * s}px)` : ''
      draw(ROW[pose.row], pose.col, pose.flip, move, pose.sink ? cellH - (pose.foot - pose.sink) : 0)
      return true
    }

    function stand(now) {
      setState({ name: 'idle', until: now + idleFor() })
    }

    // At the end of a walk of his own: he stands, or does one of his moves.
    const canMove = () => wearing.rows.includes('jump') && !still.matches
    function rest(now) {
      const what = canMove() ? pickRest() : 'stand'
      if (what === 'stand') stand(now)
      else startMove(what, { forward: true })
    }

    // Sitting, playing or jumping, facing the way he was last going. `resume` is
    // the walk to take up again after it. A jump goes `forward` only onto a spot
    // no worse for the reader than the one he is on.
    function startMove(move, { resume = null, forward = false } = {}) {
      const flip = heading.x < 0
      const from = { ...pos }
      let to = from
      if (move === 'jump' && forward) {
        const there = clamp({ x: pos.x + (flip ? -1 : 1) * JUMP_FAR * s, y: pos.y })
        if (boxHits(there) <= chosenHits) to = there
      }
      setState({ name: 'move', move, stay: moveFor(move), flip, from, to, resume })
    }

    // Off to a spot someone dragged out: his middle ends on it.
    function sendTo(x, y, now) {
      const spot = clamp({ x: x - w / 2, y: y - h / 2 })
      if (still.matches) {
        pos = spot
        drawn = ''
        hideMark()
        return
      }
      const legs = eightWayLegs(pos, spot)
      route = legs.slice(1)
      toSnow = false
      keen = false
      sent = true
      walkTo(legs[0])
      say(SENT_PROMPTS, now)
    }

    // --- To bed in the header, and up again --------------------------------

    const tree = () => (holidayActive() ? document.querySelector('.hol-ptree') : null)

    // His bed as the page is now, and him at the size he sleeps in it.
    function makeBed() {
      const was = underTree
      underTree = Boolean(tree())
      if (was !== underTree) bedShrink = 1
      setScale()
      return bedSpot()
    }

    // From the page back to the screen.
    function leaveTree() {
      if (!layer.dataset.tree) return
      delete layer.dataset.tree
      pos = { x: pos.x - window.scrollX, y: pos.y - window.scrollY }
      drawn = ''
    }

    const onScreen = (p) => p.y + h > 0 && p.y < viewH()

    // He fades away where he is, after `wait`, and the frame loop lays him down
    // in his bed once he is gone (lieDown brings him back into sight).
    function fadeToBed(now, wait = 0) {
      setState({ name: 'fade', asleep: state.name === 'nap', at: now + wait, until: now + wait + FADE_MS })
    }

    // Asleep: the tree may come, go or move with the page around it.
    function keepBed(now) {
      const art = tree()
      if (Boolean(art) !== underTree) {
        const at = layer.dataset.tree ? { x: pos.x, y: pos.y - window.scrollY } : pos
        const fades = bedMoves && !still.matches && onScreen(at)
        bedMoves = false
        if (fades) goToBed(now, true)
        else lieDown()
      } else if (art) {
        const spot = treeSpot(art.getBoundingClientRect(), { w, h })
        pos = { x: spot.x + window.scrollX, y: spot.y + window.scrollY }
      }
    }

    // Where in the header bar he sleeps: the first clear stretch past the
    // logo. With no room in the bar (a narrow phone with the cart out), he
    // curls up under its edge below the logo instead, peeking out.
    function bedSpot() {
      if (underTree) return { ...treeSpot(tree().getBoundingClientRect(), { w, h }), inBar: false }
      const bar = document.querySelector('header nav')
      if (!bar) return { x: 8, y: 8, inBar: false }
      const box = bar.getBoundingClientRect()
      const logo = bar.querySelector('a[aria-label="AUSSS home"]')
      const logoBox = logo?.getBoundingClientRect()
      const taken = [...bar.querySelectorAll('a, button, img, svg, input')]
        .filter((el) => !layer.contains(el) && el.getClientRects().length)
        .map((el) => el.getBoundingClientRect())
      const from = logoBox && logoBox.width ? logoBox.right : box.left
      // Measured at his usual bed size, so that he grows back when there is room.
      const full = { w: cellW * bedFull, h: cellH * bedFull }
      const spot = napSpot({ bar: box, taken, from, size: full })
      if (spot) return reshrink(1, { ...spot, inBar: true })
      // No room at his usual size: he curls up smaller, to fit the widest gap.
      const squeezed = squeezeSpot({ bar: box, taken, from, size: full })
      if (squeezed) return reshrink(squeezed.k, { x: squeezed.x, y: squeezed.y, inBar: true })
      reshrink(1)
      return { x: Math.max(8, logoBox?.left ?? 8), y: box.bottom - h * 0.35, inBar: false }
    }

    // Size him for the spot bedSpot chose (a no-op when the size is right).
    function reshrink(k, spot) {
      if (Math.abs(k - bedShrink) > 0.001) {
        bedShrink = k
        setScale()
      }
      return spot
    }

    function tuckIn(spot) {
      layer.dataset.high = spot.inBar ? 'true' : 'false'
    }

    // The cross: off he goes to his bed and lies down there. He walks to the
    // header, and fades over to the tree. With reduced motion he is there at
    // once. `quiet`: his bed has moved, and he fades over to it without a word.
    function goToBed(now, quiet = false) {
      leaveTree()
      setDashNapping(true)
      hush()
      hideMark()
      route = []
      sent = false
      toSnow = false
      keen = false
      bedward = true
      layer.dataset.bed = 'true'
      sprite.title = 'Wake Dash'
      if (!still.matches && (quiet || tree())) {
        fadeToBed(now, quiet ? 0 : FADE_SAYS_MS)
        if (!quiet) say(TREE_BED_PROMPTS, now)
        return
      }
      const spot = makeBed()
      tuckIn(spot)
      if (still.matches) return lieDown(spot)
      const legs = eightWayLegs(pos, spot)
      route = legs.slice(1)
      walkTo(legs[0])
      say(BED_PROMPTS, now)
    }

    function lieDown(spot = makeBed()) {
      bedward = false
      route = []
      delete layer.dataset.fading
      if (underTree) {
        layer.dataset.tree = 'true'
        pos = { x: spot.x + window.scrollX, y: spot.y + window.scrollY }
      } else {
        delete layer.dataset.tree
        pos = { x: spot.x, y: spot.y }
      }
      tuckIn(spot)
      // Already asleep (a new page, a resize, a reload), he does not drop
      // off all over again.
      const settled = state.name !== 'walk'
      setState({ name: 'nap' })
      if (settled) frame = 1 / SLEEP_FPS
      drawn = ''
    }

    // Starting the page already in bed (he was sent there earlier).
    function stillInBed() {
      bedward = true
      layer.dataset.bed = 'true'
      sprite.title = 'Wake Dash'
      lieDown()
    }

    // A click on him in bed: he gets up, says so, and walks back down.
    function wake(now) {
      setDashNapping(false)
      bedward = false
      hovered = false
      route = []
      delete layer.dataset.bed
      delete layer.dataset.fading
      sprite.title = ''
      leaveTree()
      underTree = false
      state = { name: 'idle' }
      bedShrink = 1
      setScale()
      setState({ name: 'idle', until: now + 900 })
      chosenHits = 0
      say(WAKE_PROMPTS, now)
    }

    // The marker where he is being sent: it follows the pointer while it drags
    // and stays on the spot until he gets there.
    function showMark(x, y) {
      mark.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
      mark.dataset.open = 'true'
    }
    function hideMark() {
      mark.dataset.open = 'false'
    }

    // --- The bubble ----------------------------------------------------------

    function say(list, now) {
      lastLine = pickPrompt(list, lastLine)
      text.textContent = lastLine.text
      link = lastLine.to || ''
      bubble.dataset.link = link ? 'true' : 'false'
      bubble.title = link ? 'Go there' : ''
      bubble.dataset.open = 'true'
      bubbleSize = { w: bubble.offsetWidth, h: bubble.offsetHeight }
      bubbleUntil = now + BUBBLE_SHOWS_MS
      // A line with a link is something to click: he stands still while it
      // shows, so it does not walk away from the pointer.
      if (link && state.name === 'walk' && !toSnow) {
        setState({ name: 'paused', until: bubbleUntil, resume: state.target })
      } else if (link && state.name === 'paused') {
        state.until = Math.max(state.until, bubbleUntil)
      }
      placeTheBubble()
    }

    function placeTheBubble() {
      if (!bubbleSize) return
      const me = shown()
      const at = placeBubble({ x: me.x, y: me.y, w, h }, bubbleSize, { w: viewW(), h: viewH() }, { top: headerBottom() })
      bubble.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`
      bubble.dataset.below = at.below ? 'true' : 'false'
      tail.style.left = `${Math.round(at.tailX - 4.5)}px`
    }

    function hush() {
      bubble.dataset.open = 'false'
      bubble.dataset.link = 'false'
      bubbleSize = null
      link = ''
      onBubble = false
    }

    // A bubble with a link stays while the pointer is on it, and a click on
    // it goes to the page the line is about.
    function onBubbleEnter() {
      onBubble = true
    }
    function onBubbleLeave() {
      onBubble = false
      bubbleUntil = Math.max(bubbleUntil, performance.now() + 1500)
    }
    function onBubbleClick() {
      if (!link) return
      const to = link
      hush()
      navigateRef.current(to)
    }

    // --- Pawprints -----------------------------------------------------------

    // A print under each foot that comes down in this pose, toes pointing
    // the way he is going.
    function dropPrints(step) {
      const points = wearing.footfalls[state.row]?.[step] || []
      const deg = ((Math.atan2(heading.y, heading.x) * 180) / Math.PI + 90).toFixed(0)
      for (const at of feetOnScreen(points, shown(), s, state.flip, cellW)) {
        const paw = document.createElement('span')
        paw.className = 'dash-paw'
        const y = at.y + window.scrollY - pawBase
        paw.style.transform = `translate3d(${at.x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${deg}deg)`
        paw.style.animationDuration = `${Math.round(between(2500, 3500))}ms`
        paw.addEventListener('animationend', () => paw.remove(), { once: true })
        paws.appendChild(paw)
      }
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

      // Nobody about: he lies down where he is, until the page is used again.
      if (
        !still.matches &&
        !hovered &&
        !bedward &&
        dozesOff(now - activeAt) &&
        (state.name === 'idle' || state.name === 'walk' || state.name === 'paused' || state.name === 'move')
      ) {
        setState({ name: 'sleep', until: Infinity })
      }

      // The page scrolling under him: he runs on the spot until it stops, then
      // picks up where he left off (a nap is over, though).
      // Once the scroll events stop, the speed fades, and with it the lag.
      if (now - scrolledAt > 100) scrollV *= Math.exp(-dt / LAG_EASE_MS)
      const scrolling = !still.matches && now - scrolledAt < RUN_HOLD_MS && Math.abs(scrollV) > RUN_MIN
      // In bed, or on his way there, the page scrolling does not set him running.
      if (scrolling && state.name !== 'run' && state.name !== 'parked' && state.name !== 'nap' && !bedward) {
        const before = state
        toSnow = false
        setState({ name: 'run', before, row: 'walkDown', flip: false })
        runPhase = 0
        if (!bubbleSize && Math.random() * RUN_TALKS < 1) say(RUN_PROMPTS, now)
      } else if (!scrolling && state.name === 'run' && Math.abs(lag) < 1) {
        const { before, furthest = 0 } = state
        scrollV = 0
        if (before.name === 'walk') walkTo(before.target)
        else if (before.resume) walkTo(before.resume)
        else stand(now)
        if (furthest >= viewH() * LAG_MOST * SLOW_AFTER) say(SLOW_PROMPTS, now)
      }

      // Called to the snow, he drops what he is doing and goes.
      const free = ['idle', 'walk', 'paused'].includes(state.name) || (state.name === 'move' && state.move !== 'jump')
      if (minds() && free && !toSnow && !bedward && !hovered && !onBubble && !dragging) goPlay()

      if (state.name === 'walk') {
        // The hand that called him is where he is going: it does not stop him.
        if (hovered && !toSnow) {
          setState({ name: 'paused', until: Infinity, resume: state.target })
        } else {
          const dx = state.target.x - pos.x
          const dy = state.target.y - pos.y
          const far = Math.hypot(dx, dy)
          // Sent to bed, or called to the snow, he hurries.
          const move = SPEED * s * (bedward ? BED_HURRY : toSnow && called ? SNOW_HURRY : 1) * (dt / 1000)
          if (far <= move) {
            pos = { ...state.target }
            if (route.length) {
              walkTo(route.shift())
            } else if (bedward) {
              // The page may have scrolled, or the tree come or gone, since he
              // set out: if he can be seen to be in the wrong place, he goes on.
              const spot = makeBed()
              if (underTree) {
                fadeToBed(now)
              } else if (Math.hypot(spot.x - pos.x, spot.y - pos.y) > 4 * s) {
                const legs = eightWayLegs(pos, spot)
                route = legs.slice(1)
                walkTo(legs[0])
              } else {
                lieDown(spot)
              }
            } else if (toSnow) {
              play(now)
            } else if (sent) {
              hideMark()
              setState({ name: 'idle', until: now + SENT_STAYS_MS })
            } else {
              rest(now)
            }
          } else {
            heading = { x: dx / far, y: dy / far }
            pos = { x: pos.x + heading.x * move, y: pos.y + heading.y * move }
          }
        }
      } else if (state.name === 'paused') {
        if (!hovered && state.until === Infinity) state.until = now + 300
        if (onBubble) state.until = Math.max(state.until, now + 300)
        if (now >= state.until) walkTo(state.resume)
      } else if (state.name === 'idle') {
        if (now >= state.until && !hovered && !dragging) setOff()
      } else if (state.name === 'fade') {
        if (now >= state.at) layer.dataset.fading = 'true'
        if (now >= state.until) {
          hush()
          lieDown()
        }
      } else if (state.name === 'nap') {
        keepBed(now)
      } else if (state.name === 'sleep') {
        if (now >= state.until) stand(now)
      } else if (state.name === 'move') {
        const pose = movePose(state.move, frame, state.stay)
        // With a mouse on him he stays at it, so the cross can be reached.
        if (hovered && pose.round) state.stay += dt / 1000
        pos = { x: state.from.x + (state.to.x - state.from.x) * pose.air, y: state.from.y }
        if (pose.done) {
          const { resume } = state
          if (!resume) stand(now)
          // His line has a link: he waits by it, as he does out walking.
          else if (link) setState({ name: 'paused', until: bubbleUntil, resume })
          else walkTo(resume)
        }
      }

      if (state.name === 'snow' && !playOn()) {
        // One game after another while the bank is in sight. With a mouse on him he
        // stands between two of them, so the cross can be reached.
        if (keen && !hovered && snowLine(pos.x) !== null) {
          newGame()
          playOn()
        } else {
          stand(now)
        }
      }
      if (state.name === 'snow') {
        // playOn has drawn him
      } else if (state.name === 'run') {
        state.row = scrollV > 0 ? 'walkDown' : 'walkUp'
        heading = { x: 0, y: scrollV > 0 ? 1 : -1 }
        // Behind, he falls further back the faster the page goes, never off
        // the screen, and catches up as it slows.
        const top = headerBottom() + 4 - pos.y
        const bottom = viewH() - h - 4 - pos.y
        const want = Math.max(-viewH() * LAG_MOST, Math.min(viewH() * LAG_MOST, -scrollV * LAG_PER_SPEED))
        const goal = Math.max(Math.min(0, top), Math.min(Math.max(0, bottom), want))
        // Once the page has stopped he puts on a spurt to close the gap.
        const ease = scrolling ? LAG_EASE_MS : LAG_EASE_MS * 0.6
        const catchUp = (lag - goal) * (1 - Math.exp(-dt / ease))
        lag -= catchUp
        state.furthest = Math.max(state.furthest || 0, Math.abs(lag))
        if (Math.abs(lag) < 1.5 && !scrolling) lag = 0
        // His legs go as fast as the page, or as he is catching up.
        const pace = Math.max(Math.abs(scrollV), Math.abs(catchUp) * (1000 / Math.max(1, dt)))
        runPhase += (dt / 1000) * runRate(pace, s, poses[state.row])
        const step = Math.floor(runPhase) % poses[state.row]
        draw(ROW[state.row], step, false, step % 2 ? `translateY(${-s}px)` : '')
        if (step !== lastStep) {
          lastStep = step
          dropPrints(step)
        }
      } else if (state.name === 'walk') {
        const step = Math.floor(frame * WALK_FPS * (bedward ? BED_HURRY : toSnow && called ? SNOW_LEGS : 1)) % poses[state.row]
        // His body rises a pixel as each pair of legs passes under it.
        const wobble = step % 2 ? `translateY(${-s}px)` : ''
        draw(ROW[state.row], step, state.flip, wobble)
        if (step !== lastStep) {
          lastStep = step
          dropPrints(step)
        }
      } else if (state.name === 'move') {
        const pose = movePose(state.move, frame, state.stay)
        const up = Math.round(pose.rise * JUMP_HIGH) * s
        draw(ROW[pose.row], pose.col, state.flip, up ? `translateY(${-up}px)` : '')
      } else if (state.name === 'sleep') {
        draw(ROW.sleep, asleepPose(), false, '')
      } else if (state.name === 'fade' && state.asleep) {
        draw(ROW.sleep, 1, false, '')
      } else if (state.name === 'nap') {
        draw(ROW.sleep, still.matches ? 1 : asleepPose(), false, '')
      } else if (state.name === 'parked') {
        draw(ROW.idle, 0, false, '') // the tail at rest
      } else {
        // Standing: the tail wags, and now and then he blinks (the blink row,
        // the drawing's own poses, the tail still for that moment).
        const blink = IDLE_STEPS[Math.floor(frame * IDLE_FPS) % IDLE_STEPS.length]
        if (blink !== 1) draw(ROW.blink, blink, false, '')
        else draw(ROW.idle, Math.floor(frame * WAG_FPS) % poses.idle, false, '')
      }

      const pageShift = pawBase - window.scrollY
      if (pageShift !== shifted) {
        shifted = pageShift
        paws.style.transform = `translate3d(0, ${pageShift}px, 0)`
      }

      if (now >= nextAmbient) {
        nextAmbient = now + between(AMBIENT_EVERY_S[0], AMBIENT_EVERY_S[1]) * 1000
        if (state.name !== 'sleep' && state.name !== 'nap' && !bedward && !yielding && !bubbleSize) {
          const aboutPage = pageLineNext || Math.random() < PAGE_LINE_SHARE
          say(aboutPage ? promptsFor(pathRef.current) : RANDOM_PROMPTS, now)
          pageLineNext = false
        }
      }
      // Up from his nap, he stays over the header until he is out of it.
      if (layer.dataset.high === 'true' && (!bedward || underTree) && state.name !== 'nap' && pos.y >= headerBottom()) {
        layer.dataset.high = 'false'
      }
      if (bubbleSize) {
        if (now >= bubbleUntil && !onBubble) hush()
        else placeTheBubble()
      }
    }

    // Every CHECK_MS: is he standing on something to click? Then clicks go
    // through him, and once the page has stopped scrolling he moves off it.
    function check() {
      // In bed (or on his way) he is there to be clicked awake.
      const over = !bedward && state.name !== 'nap' && boxHits(pos) > 0
      if (over !== yielding) {
        yielding = over
        layer.dataset.yield = over ? 'true' : 'false'
      }
      // Where someone sent him, he goes and stays a while, buttons or not.
      if (!over || sent || dragging || performance.now() - scrolledAt < SETTLED_MS) return
      // Asleep, he stays where he is: the click goes through him anyway, and
      // getting up would wake him while nobody is there.
      if (state.name === 'idle' || (state.name === 'move' && state.move !== 'jump')) {
        if (boxHits(pos) > chosenHits) setOff()
      } else if (state.name === 'parked') {
        park()
      } else if (state.name === 'walk' && !route.length && boxHits(state.target) > chosenHits) {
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
      pawBase = window.scrollY
      shifted = 0
      paws.style.transform = ''
      hush()
      const now = performance.now()
      nextAmbient = now + between(PAGE_LINE_AFTER_S[0], PAGE_LINE_AFTER_S[1]) * 1000
      pageLineNext = true
      if (bedward || state.name === 'nap' || dashMode() === 'nap') {
        stillInBed()
      } else if (still.matches) {
        park()
      } else {
        walkIn(false)
      }
      last = now
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(tick)
    }

    // He walks in from beyond the left edge, or, on `either`, whichever edge
    // a coin toss picks, at a height anywhere he can walk.
    function walkIn(either) {
      const b = bounds()
      const right = either && Math.random() < 0.5
      pos = { x: right ? viewW() : -w, y: b.minY + Math.random() * Math.max(0, b.maxY - b.minY) }
      setOff()
    }

    // A new page: the old trail, bubble and marker go, and he comes in again
    // from a side. Mid-drag, he is left in the hand.
    enterRef.current = () => {
      if (layer.dataset.ready !== 'true' || dragging) return
      paws.replaceChildren()
      pawBase = window.scrollY
      shifted = 0
      paws.style.transform = ''
      hush()
      hovered = false
      // Something about the new page soon after he has walked in.
      nextAmbient = performance.now() + between(PAGE_LINE_AFTER_S[0], PAGE_LINE_AFTER_S[1]) * 1000
      pageLineNext = true
      bedMoves = false
      // In bed he stays in bed: the new page's header may be laid out
      // differently (Back comes and goes), so he finds his spot again once
      // it is drawn.
      if (bedward || state.name === 'nap') requestAnimationFrame(() => lieDown())
      else if (still.matches) park()
      else walkIn(true)
      drawn = ''
    }

    goToBedRef.current = () => {
      if (layer.dataset.ready === 'true' && !bedward && state.name !== 'nap') goToBed(performance.now())
    }

    function onResize() {
      setScale()
      if (bedward || state.name === 'nap') return lieDown()
      if (state.name === 'parked') return park()
      pos = clamp(pos)
      if (state.name === 'move' || state.name === 'snow') stand(performance.now())
      if (state.name === 'walk') walkTo(clamp(state.target))
      if (state.name === 'paused') state.resume = clamp(state.resume)
      route = route.map(clamp)
    }

    // Someone is using the page: if he is asleep, he wakes.
    function onActive() {
      activeAt = performance.now()
      if (state.name === 'sleep') stand(activeAt)
    }

    function onScroll() {
      onActive()
      const now = performance.now()
      const y = window.scrollY
      const gap = now - lastScrollT
      // A first event after a pause says only where the page is, not how fast
      // it goes; after that each one is averaged in.
      if (gap > 0 && gap < 150) {
        const speed = ((y - lastScrollY) / gap) * 1000
        scrollV = scrollV * 0.6 + speed * 0.4
      }
      lastScrollY = y
      lastScrollT = now
      scrolledAt = now
    }

    // A mouse over him stops him, so the cross can be reached. A finger
    // passes over him too, but does not stay.
    function onEnter(e) {
      if (e.pointerType === 'mouse') hovered = true
    }
    function onLeave() {
      hovered = false
    }

    // Press on him and drag: a marker follows the pointer, and where it is
    // let go he walks to. A press that hardly moves is a click.
    function onPressDown(e) {
      // In bed a press is only ever a click, to wake him.
      if (e.button !== 0 || bedward || state.name === 'nap') return
      press ={ x: e.clientX, y: e.clientY, id: e.pointerId }
      dragged = false
    }
    function onPressMove(e) {
      if (!press || e.pointerId !== press.id) return
      if (!dragging) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_FROM) return
        dragging = true
        sprite.setPointerCapture(e.pointerId)
        layer.dataset.drag = 'true'
        const now = performance.now()
        if (state.name === 'walk') setState({ name: 'paused', until: Infinity, resume: state.target })
        else if (state.name !== 'paused' && state.name !== 'parked') setState({ name: 'idle', until: Infinity })
        if (bubbleSize) hush()
        activeAt = now
      }
      showMark(e.clientX, e.clientY)
    }
    function onPressEnd(e) {
      if (!press || e.pointerId !== press.id) return
      press = null
      if (!dragging) return
      dragging = false
      dragged = true
      hovered = false
      delete layer.dataset.drag
      if (e.type === 'pointercancel') {
        hideMark()
        stand(performance.now())
        return
      }
      sendTo(e.clientX, e.clientY, performance.now())
    }

    function onClick() {
      // The click that ends a drag is not a click on him.
      if (dragged) {
        dragged = false
        return
      }
      const now = performance.now()
      const woke = bedward || state.name === 'nap'
      // Up and about in his scarf, he jumps for real; otherwise it is the hop.
      const jumps = !woke && canMove() && ['idle', 'walk', 'paused', 'move'].includes(state.name)
      if (woke) {
        wake(now)
      } else if (jumps) {
        // A second click while he is in the air does not start him again.
        if (state.move !== 'jump') startMove('jump', { resume: state.name === 'walk' ? state.target : state.resume })
      } else if (state.name === 'sleep') {
        stand(now)
      } else if (state.name === 'walk') {
        setState({ name: 'paused', until: now + PAUSE_MS, resume: state.target })
      } else if (state.name === 'paused') {
        state.until = Math.max(state.until, now + PAUSE_MS)
      }
      if (!jumps) startHop()
      if (!woke) say(CLICK_PROMPTS, now)
    }
    function startHop() {
      if (still.matches) return
      hop.classList.remove('is-hopping')
      void hop.offsetWidth // start the hop again if he is mid-hop
      hop.classList.add('is-hopping')
    }
    function onHopEnd() {
      hop.classList.remove('is-hopping')
    }

    // The sheet is fetched only now, once the page itself is up, and he shows
    // when it has arrived.
    let gone = false
    let timer = 0
    let wanted = null
    function dress(next) {
      if (wanted === next) return
      wanted = next
      const sheet = new Image()
      sheet.onload = () => {
        // Gone, or asked to change again while this one was on its way.
        if (gone || wanted !== next) return
        wearing = next
        sprite.style.backgroundImage = `url(${next.src})`
        if (timer) {
          if (state.name === 'move' || state.name === 'snow') stand(performance.now())
          setScale() // the other sheet has its own number of rows
          startHop()
          return
        }
        layer.dataset.ready = 'true'
        begin()
        timer = window.setInterval(check, CHECK_MS)
      }
      // Without his Christmas clothes he still comes, in his own skin.
      sheet.onerror = () => {
        if (!gone && wanted === next && next !== DASH_SHEET && !timer) dress(DASH_SHEET)
      }
      sheet.src = next.src
    }
    dress(outfit())
    const offHoliday = onHolidayChange(() => {
      bedMoves = true
      dress(outfit())
    })

    window.addEventListener('scroll', onScroll, { passive: true })
    const activity = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']
    for (const name of activity) window.addEventListener(name, onActive, { passive: true })
    window.addEventListener('resize', onResize)
    still.addEventListener('change', begin)
    mover.addEventListener('pointerenter', onEnter)
    mover.addEventListener('pointerleave', onLeave)
    sprite.addEventListener('click', onClick)
    sprite.addEventListener('pointerdown', onPressDown)
    sprite.addEventListener('pointermove', onPressMove)
    sprite.addEventListener('pointerup', onPressEnd)
    sprite.addEventListener('pointercancel', onPressEnd)
    hop.addEventListener('animationend', onHopEnd)
    bubble.addEventListener('pointerenter', onBubbleEnter)
    bubble.addEventListener('pointerleave', onBubbleLeave)
    bubble.addEventListener('click', onBubbleClick)

    return () => {
      gone = true
      offHoliday()
      cancelAnimationFrame(raf)
      window.clearInterval(timer)
      window.removeEventListener('scroll', onScroll)
      for (const name of activity) window.removeEventListener(name, onActive)
      window.removeEventListener('resize', onResize)
      still.removeEventListener('change', begin)
      mover.removeEventListener('pointerenter', onEnter)
      mover.removeEventListener('pointerleave', onLeave)
      sprite.removeEventListener('click', onClick)
      sprite.removeEventListener('pointerdown', onPressDown)
      sprite.removeEventListener('pointermove', onPressMove)
      sprite.removeEventListener('pointerup', onPressEnd)
      sprite.removeEventListener('pointercancel', onPressEnd)
      hop.removeEventListener('animationend', onHopEnd)
      bubble.removeEventListener('pointerenter', onBubbleEnter)
      bubble.removeEventListener('pointerleave', onBubbleLeave)
      bubble.removeEventListener('click', onBubbleClick)
    }
  }, [])

  // On every move to another page (not the first one) he walks in again.
  useEffect(() => {
    if (shownPath.current === pathname) return
    shownPath.current = pathname
    enterRef.current?.()
  }, [pathname])

  return (
    <div ref={layerRef} className="dash-layer" aria-hidden="true" data-ready="false" data-yield="false">
      <div ref={pawsRef} className="dash-paws" />
      <div ref={markRef} className="dash-mark" data-open="false" />
      <div ref={moverRef} className="dash-mover">
        <div ref={hopRef} className="dash-hop">
          <div ref={spriteRef} className="dash-sprite" />
        </div>
        <button
          type="button"
          tabIndex={-1}
          title="Send Dash to bed"
          onClick={() => goToBedRef.current?.()}
          className="dash-hide grid h-6 w-6 place-items-center rounded-full border border-line/20 bg-page text-ink shadow-md hover:bg-sunk"
        >
          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <div ref={bubbleRef} className="dash-bubble" data-open="false" data-below="false" data-link="false">
        <span ref={textRef} />
        <span ref={tailRef} className="dash-tail" />
      </div>
    </div>
  )
}
