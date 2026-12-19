// Looks at the holiday theme (src/components/christmas) in a headless browser
// with motion left on, which the page walk never does: `npm run walk` forces
// reduced motion. Needs the dev server on :5173.
//
//   node scripts/holiday-check.mjs ribbon     the ribbon, off state
//
// Pictures go to .page-walk/holiday/.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = process.env.BASE || 'http://localhost:5173'
const OUT = '.page-walk/holiday'
mkdirSync(OUT, { recursive: true })
const what = process.argv[2] || 'ribbon'

const browser = await chromium.launch()
const problems = []

// How far the page's first line is under the lowest bulb.
const clearance = (page) =>
  page.evaluate(() => {
    const low = Math.max(...[...document.querySelectorAll('.hol-bulb')].map((b) => b.getBoundingClientRect().bottom))
    const lines = [...document.querySelectorAll('main :is(a, p, h1, h2)')].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height)
    return Math.round(Math.min(...lines.map((r) => r.top)) - low)
  })

// The site settings a visitor reads, with the portal's holiday mode as given:
// on, whatever the live site has. `offer` is an object whose `value` may change.
const offering = (ctx, offer) =>
  ctx.route('**/rest/v1/site_settings*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify([{ key: 'holidayMode', value: offer.value }]) }),
  )

async function open(width, height, { theme = 'light', holiday = false, wake = false, scale = 1, offer = { value: { on: true } } } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale })
  await offering(ctx, offer)
  await ctx.addInitScript(
    ([t, h, w]) => {
      localStorage.setItem('theme', t)
      if (h) localStorage.setItem('ausss-holiday', 'on')
      if (w) sessionStorage.setItem('ausss-dash', 'on')
    },
    [theme, holiday, wake],
  )
  const page = await ctx.newPage()
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`${page.url()} console: ${m.text()}`)
  })
  page.on('pageerror', (e) => problems.push(`${page.url()} error: ${e.message}`))
  return page
}

if (what === 'ribbon') {
  for (const theme of ['light', 'dark']) {
    for (const [w, h] of [[375, 720], [820, 900], [1440, 900]]) {
      for (const path of ['/', '/committees/scope']) {
        const page = await open(w, h, { theme, scale: 2 })
        await page.goto(BASE + path, { waitUntil: 'networkidle' })
        await page.waitForTimeout(3200) // the opening sway has come to rest
        const name = `${theme}-${w}-${path === '/' ? 'home' : 'scope'}`
        await page.screenshot({ path: `${OUT}/ribbon-${name}.png`, clip: { x: 0, y: 0, width: w, height: 420 } })
        const box = await page.locator('.ribbon-pull__btn').boundingBox()
        // Does it sit on any control of the bar? (Not the membership button:
        // on the desktop bar the ribbon hangs from behind that one.)
        const hit = await page.evaluate(() => {
          const r = document.querySelector('.ribbon-pull__swing').getBoundingClientRect()
          return [...document.querySelectorAll('header nav a, header nav button')]
            .filter((el) => el.getClientRects().length && !el.hasAttribute('data-ribbon-anchor'))
            .filter((el) => {
              const b = el.getBoundingClientRect()
              return b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top
            })
            .map((el) => el.textContent.trim() || el.getAttribute('aria-label'))
        })
        // Nor may it cover the hero's first line.
        const covers = await page.evaluate(() => {
          const line = document.querySelector('#home > .container-prose > p')?.getBoundingClientRect()
          const r = document.querySelector('.ribbon-pull__swing').getBoundingClientRect()
          return line ? Math.round(line.right - r.left) : null
        })
        if (covers !== null) console.log(`${name}: the first line ends ${-covers}px before the ribbon`)
        if (covers > 0) problems.push(`${name}: ribbon covers ${covers}px of the hero's first line`)
        if (hit.length) problems.push(`${name}: ribbon overlaps ${hit.join(', ')}`)
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        if (over > 0) problems.push(`${name}: page is ${over}px wider than the screen`)
        if (w === 1440 && path === '/') {
          await page.screenshot({
            path: `${OUT}/ribbon-${theme}-closeup.png`,
            clip: { x: box.x - 150, y: box.y - 30, width: 220, height: 190 },
          })
          await page.locator('.ribbon-pull__btn').hover()
          await page.waitForTimeout(300)
          await page.screenshot({
            path: `${OUT}/ribbon-${theme}-hover.png`,
            clip: { x: box.x - 150, y: box.y - 30, width: 220, height: 190 },
          })
          // A real drag: down past the catch, held, then let go.
          const cx = box.x + box.width / 2
          // Take hold of it below the bar: its top is behind the bar's controls.
          const grab = (await page.locator('header').boundingBox()).height + 30
          await page.mouse.move(cx, grab)
          await page.mouse.down()
          await page.mouse.move(cx - 6, grab + 100, { steps: 12 })
          await page.waitForTimeout(350)
          await page.screenshot({
            path: `${OUT}/ribbon-${theme}-pulled.png`,
            clip: { x: box.x - 150, y: box.y - 30, width: 220, height: 260 },
          })
          const armed = await page.locator('.ribbon-pull__btn').getAttribute('data-armed')
          await page.mouse.up()
          await page.waitForTimeout(1500)
          const pressed = await page.locator('.ribbon-pull__btn').getAttribute('aria-pressed')
          const saved = await page.evaluate(() => localStorage.getItem('ausss-holiday'))
          console.log(`${theme} drag: armed=${armed} pressed=${pressed} saved=${saved}`)
          await page.locator('.ribbon-pull__btn').focus()
          await page.keyboard.press('Enter')
          await page.waitForTimeout(200)
          console.log(`${theme} Enter: pressed=${await page.locator('.ribbon-pull__btn').getAttribute('aria-pressed')}`)
          await page.keyboard.press('Space')
          console.log(`${theme} Space: pressed=${await page.locator('.ribbon-pull__btn').getAttribute('aria-pressed')}`)
        }
        await page.context().close()
      }
    }
  }
}


if (what === 'shell') {
  for (const theme of ['light', 'dark']) {
    for (const [w, h] of [[375, 720], [820, 900], [1440, 900]]) {
      const page = await open(w, h, { theme, holiday: true })
      await page.goto(BASE + '/', { waitUntil: 'networkidle' })
      await page.waitForTimeout(3500)
      await page.screenshot({ path: `${OUT}/shell-${theme}-${w}-home.png` })
      // The bulbs hang over the top of the hero: none may reach its first line.
      const gap = await page.evaluate(() => {
        const bulbs = [...document.querySelectorAll('.hol-bulb')].map((b) => b.getBoundingClientRect().bottom)
        const line = document.querySelector('#home > .container-prose > p')
        return bulbs.length && line ? line.getBoundingClientRect().top - Math.max(...bulbs) : null
      })
      console.log(`${theme} ${w}: first line is ${gap === null ? '?' : Math.round(gap)}px below the bulbs`)
      if (gap === null || gap < 0) problems.push(`shell ${theme} ${w}: the lights cover the hero's first line`)
      if (w === 1440) {
        await page.screenshot({ path: `${OUT}/shell-${theme}-bar.png`, clip: { x: 700, y: 60, width: 740, height: 150 } })
      }
      await page.goto(BASE + '/committees/scome', { waitUntil: 'networkidle' })
      await page.waitForTimeout(2500)
      await page.screenshot({ path: `${OUT}/shell-${theme}-${w}-scome.png` })
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await page.waitForTimeout(1200)
      await page.screenshot({ path: `${OUT}/shell-${theme}-${w}-footer.png` })
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      if (over > 0) problems.push(`shell ${theme} ${w}: page is ${over}px wider than the screen`)
      await page.context().close()
    }
  }
}

// The fairy lights: they blink, a click turns a bulb off, and no bulb ever takes
// a click from a control under it or hangs over the floating Back button.
if (what === 'lights') {
  const look = async ([w, h, theme]) => {
    const page = await open(w, h, { theme, holiday: true, scale: 2 })
    await page.goto(BASE + '/committees/scora', { waitUntil: 'networkidle' })
    await page.waitForSelector('.hol-lights[data-stage="on"]')
    const read = () =>
      page.evaluate(() => [...document.querySelectorAll('.hol-bulb__lit')].map((b) => b.dataset.lit === 'true'))
    const seen = []
    for (let i = 0; i < 6; i++) {
      seen.push(await read())
      await page.waitForTimeout(900)
    }
    if (new Set(seen.map(String)).size < 2) problems.push(`lights ${w}: they never blink`)
    if (!seen.every((s) => s.every((on, i) => i % 8 !== 1 || on))) problems.push(`lights ${w}: SCORA's bulbs go out on its own page`)
    await page.screenshot({ path: `${OUT}/lights-${w}.png`, clip: { x: 0, y: 0, width: Math.min(w, 1000), height: 220 } })
    const facts = await page.evaluate(() => {
      const bulbs = [...document.querySelectorAll('.hol-bulb')].map((b) => b.getBoundingClientRect())
      const back = [...document.querySelectorAll('button[aria-label^="Go back"]')].map((b) => b.getBoundingClientRect()).find((r) => r.width)
      const over = bulbs.filter((b) => back && b.left < back.right && b.right > back.left && b.top < back.bottom && b.bottom > back.top)
      const taken = bulbs.filter((b) => document.elementFromPoint(b.left + b.width / 2, b.top + 34)?.closest('.hol-lights'))
      return { bulbs: bulbs.length, over: over.length, taken: taken.length, wide: document.documentElement.scrollWidth - innerWidth }
    })
    if (facts.over) problems.push(`lights ${w}: ${facts.over} bulbs hang over Back`)
    if (facts.taken) problems.push(`lights ${w}: ${facts.taken} bulbs take clicks`)
    if (facts.wide > 0) problems.push(`lights ${w}: the page is ${facts.wide}px too wide`)
    // The second bulb is SCORA's, always lit here: a click on bare page puts it out.
    const first = await clearance(page)
    console.log(`lights ${w}: the page's first line is ${first}px below the bulbs`)
    if (first < 0) problems.push(`lights ${w}: the bulbs cover the page's first line`)
    const spot = await page.evaluate((controls) => {
      const bulbs = [...document.querySelectorAll('.hol-bulb')]
      for (let i = 1; i < bulbs.length; i += 8) {
        const r = bulbs[i].getBoundingClientRect()
        const at = { i, x: r.left + r.width / 2, y: r.top + 34 }
        const el = document.elementFromPoint(at.x, at.y)
        if (el && !el.closest(controls)) return at
      }
      return null
    }, 'a, button, input, select, textarea, label, summary, iframe, [role="button"]')
    if (!spot) problems.push(`lights ${w}: no bulb to click`)
    else {
      await page.mouse.click(spot.x, spot.y)
      await page.waitForTimeout(100)
      if ((await read())[spot.i]) problems.push(`lights ${w}: a click does not turn a bulb off`)
    }
    await page.locator('footer').scrollIntoViewIfNeeded()
    await page.evaluate(() => {
      const top = document.querySelector('footer').getBoundingClientRect().top + scrollY
      scrollTo({ top: top - 240, behavior: 'instant' })
    })
    await page.waitForTimeout(900)
    await page.screenshot({ path: `${OUT}/lights-${w}-footer.png`, clip: { x: 0, y: 200, width: w, height: 300 } })
    console.log(`lights ${w}: ${facts.bulbs} bulbs`)
    await page.context().close()
  }
  await Promise.all([[375, 720, 'light'], [820, 900, 'dark'], [1440, 900, 'light']].map(look))
}

// Dash's Christmas clothes: only fetched once the theme is on, put on and taken
// off with it, and worn asleep in the bar and walking about.
if (what === 'dash') {
  const worn = (page, name) =>
    page.waitForFunction(
      (n) => getComputedStyle(document.querySelector('.dash-sprite')).backgroundImage.includes(n),
      name,
      { timeout: 15000 },
    )
  for (const [w, h] of [[375, 720], [820, 900], [1440, 900]]) {
    const page = await open(w, h, { theme: w === 820 ? 'dark' : 'light', scale: 2, wake: true })
    const fetched = []
    page.on('request', (r) => r.resourceType() === 'image' && fetched.push(r.url()))
    await page.goto(BASE + '/privacy', { waitUntil: 'networkidle' })
    await worn(page, 'dash-sprites')
    if (fetched.some((u) => u.includes('dash-christmas'))) problems.push(`dash ${w}: the Christmas sheet is fetched with the theme off`)
    await page.locator('.ribbon-pull__btn').focus()
    await page.keyboard.press('Enter')
    await worn(page, 'dash-christmas')
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(700)
      const b = await page.locator('.dash-sprite').boundingBox()
      const x = Math.max(0, Math.min(w - 220, b.x - 60))
      const y = Math.max(0, Math.min(h - 180, b.y - 50))
      await page.screenshot({ path: `${OUT}/dash-${w}-${i}.png`, clip: { x, y, width: 220, height: 180 } })
    }
    await page.locator('.ribbon-pull__btn').focus()
    await page.keyboard.press('Enter')
    await worn(page, 'dash-sprites')
    // With the theme already on, the first picture fetched is the Christmas one.
    const second = await open(w, h, { holiday: true })
    const first = []
    second.on('request', (r) => r.resourceType() === 'image' && r.url().includes('dash-') && first.push(r.url()))
    await second.goto(BASE + '/privacy', { waitUntil: 'networkidle' })
    await worn(second, 'dash-christmas')
    if (first.some((u) => u.includes('dash-sprites'))) problems.push(`dash ${w}: the plain sheet is fetched too`)
    console.log(`dash ${w}: changes both ways`)
    await second.context().close()
    await page.context().close()
  }
}


// Dash in his scarf, up and about: watched through every pose of his three moves,
// then clicked, which makes him jump. Which move ends a walk is a dice roll on the
// site; here they are dealt in turn, so the check never waits on luck.
if (what === 'moves') {
  const watch = async ([w, h, theme]) => {
    const page = await open(w, h, { theme, scale: 2, wake: true })
    let dealt = false
    await page.route('**/src/lib/dashBrain.js*', async (route) => {
      const answer = await route.fetch()
      const code = await answer.text()
      const start = 'export function pickRest(roll = Math.random) {'
      dealt = code.includes(start)
      const turn = "const n = (globalThis.__rest = (globalThis.__rest ?? -1) + 1); return ['sit', 'play', 'jump'][n % 3]"
      await route.fulfill({ response: answer, body: code.replace(start, `${start} ${turn};`) })
    })
    await page.goto(BASE + '/privacy', { waitUntil: 'networkidle' })
    await page.waitForSelector('.dash-layer[data-ready="true"]')
    if (!dealt) problems.push(`moves ${w}: pickRest has changed, so the moves could not be dealt in turn`)
    const all = ['sit', 'play', 'jump'].flatMap((m) => [0, 1, 2, 3].map((c) => `${m}-${c}`))
    const shots = new Set()
    const until = Date.now() + 150000
    for (let i = 0; Date.now() < until && !all.every((id) => shots.has(id)); i++) {
      // Someone is there, so he does not doze off.
      if (i % 40 === 0) await page.mouse.move(2 + (i % 80) / 20, 2)
      const at = await page.evaluate(() => {
        const layer = document.querySelector('.dash-layer')
        const el = document.querySelector('.dash-sprite')
        const r = el.getBoundingClientRect()
        const col = Math.round(-parseFloat(el.style.backgroundPositionX) / r.width)
        return { state: layer.dataset.state, row: layer.dataset.row, col, x: r.x, y: r.y, w: r.width, h: r.height }
      })
      if (at.state === 'move') {
        const id = `${at.row}-${at.col}`
        if (!shots.has(id)) {
          shots.add(id)
          const x = Math.max(0, Math.min(w - 220, at.x - 40))
          const y = Math.max(0, Math.min(h - 180, at.y - 40))
          await page.screenshot({ path: `${OUT}/move-${w}-${id}.png`, clip: { x, y, width: 220, height: 180 } })
        }
      }
      await page.waitForTimeout(60)
    }
    console.log(`moves ${w}: saw ${[...shots].sort().join(' ')}`)
    const missed = all.filter((id) => !shots.has(id))
    if (missed.length) problems.push(`moves ${w}: never saw ${missed.join(' ')}`)
    // The click: sent straight to him, as he may be walking.
    await page.waitForFunction(() => ['walk', 'idle'].includes(document.querySelector('.dash-layer').dataset.state))
    await page.evaluate(() => document.querySelector('.dash-sprite').click())
    const row = await page
      .waitForFunction(() => document.querySelector('.dash-layer').dataset.row === 'jump', null, { timeout: 1000 })
      .then(() => 'jump', () => 'nothing')
    if (row !== 'jump') problems.push(`moves ${w}: a click does not make him jump`)
    await page.waitForFunction(() => document.querySelector('.dash-layer').dataset.state !== 'move', null, { timeout: 3000 })
    console.log(`moves ${w}: a click makes him ${row}, and he goes on after it`)
    await page.context().close()
  }
  await Promise.all([[375, 720, 'light'], [820, 900, 'dark'], [1440, 900, 'light']].map(watch))
}


if (what === 'tree') {
  for (const theme of ['light', 'dark']) {
    for (const [w, h] of [[390, 844], [820, 1100], [1440, 900]]) {
      const page = await open(w, h, { theme, holiday: true, scale: 2 })
      await page.goto(BASE + '/', { waitUntil: 'networkidle' })
      await page.waitForSelector('.hol-ptree')
      await page.locator('.hol-tree').scrollIntoViewIfNeeded()
      await page.evaluate(() => document.querySelector('.hol-tree').closest('section').scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(2500)
      await page.screenshot({ path: `${OUT}/tree-${theme}-${w}-band.png` })
      if (w === 1440) {
        const box = await page.locator('.hol-tree').boundingBox()
        await page.screenshot({ path: `${OUT}/tree-${theme}-closeup.png`, clip: { x: box.x - 20, y: box.y - 90, width: box.width + 40, height: box.height + 110 } })
        await page.locator('.hol-ptree__hang').nth(1).hover()
        await page.waitForTimeout(450)
        await page.screenshot({ path: `${OUT}/tree-${theme}-hover.png`, clip: { x: box.x, y: box.y + box.height * 0.1, width: box.width, height: box.height * 0.45 } })
      }
      await page.context().close()
    }
  }
}


// A double click (a double tap on a phone) on each ornament opens its page, and
// a single one does not.
if (what === 'links') {
  const visit = async (part) => {
    const phone = part === 0
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: part === 1 ? 820 : 1440, height: 1100 }, hasTouch: phone, isMobile: phone })
    await ctx.addInitScript(() => localStorage.setItem('ausss-holiday', 'on'))
    const page = await ctx.newPage()
    page.on('pageerror', (e) => problems.push(`${page.url()} error: ${e.message}`))
    await page.goto(BASE + '/', { waitUntil: 'networkidle' })
    const hang = page.locator('.hol-ptree__hang')
    await hang.first().waitFor()
    const n = await hang.count()
    const went = []
    for (let i = phone ? 0 : part; i < n; i += phone ? 1 : 2) {
      // Asked for again until it holds: a page just opened may still go to its top.
      await page.waitForFunction(
        (k) => {
          const el = document.querySelectorAll('.hol-ptree__hang')[k]
          const r = el.getBoundingClientRect()
          const there = r.top > 200 && r.bottom < innerHeight - 100
          if (!there) el.scrollIntoView({ block: 'center', behavior: 'instant' })
          globalThis.held = there ? (globalThis.held || 0) + 1 : 0
          return globalThis.held > 3 && document.querySelector('.hol-ptree.is-in')
        },
        i,
        { polling: 100 },
      )
      const middle = async () => {
        const r = await hang.nth(i).boundingBox()
        return [r.x + r.width / 2, r.y + r.height / 2]
      }
      const press = async () => (phone ? page.touchscreen.tap(...(await middle())) : page.mouse.click(...(await middle())))
      await press()
      await page.waitForTimeout(600)
      const label = await page.locator('.hol-tree__tip').textContent()
      const here = await page.evaluate(() => location.pathname + location.hash)
      if (here !== '/') problems.push(`links: one click on ${label} already left for ${here}`)
      await press()
      await press()
      // The candy cane and the like belong to nobody.
      if (label.startsWith('Just a')) {
        await page.waitForTimeout(700)
        if (await page.evaluate(() => location.pathname + location.hash !== '/')) problems.push(`links: ${label} opens a page`)
        continue
      }
      const left = await page.waitForFunction(() => location.pathname + location.hash !== '/', null, { timeout: 3000 }).then(() => true, () => false)
      if (!left) {
        problems.push(`links: a double ${phone ? 'tap' : 'click'} on ${label} goes nowhere`)
        continue
      }
      await page.locator('main h1, main h2').first().waitFor()
      const to = await page.evaluate(() => location.pathname + location.hash)
      const title = await page.title()
      if (/not found/i.test(title)) problems.push(`links: ${label} goes to a missing page, ${to}`)
      if (to.includes('#')) {
        await page.waitForTimeout(1500)
        const seen = await page.evaluate(() => {
          const r = document.querySelector(location.hash)?.getBoundingClientRect()
          return Boolean(r && r.top < innerHeight && r.bottom > 0)
        })
        if (!seen) problems.push(`links: ${label} does not scroll to ${to}`)
      }
      went.push(`${label} -> ${to}`)
      await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' })
      await hang.first().waitFor()
    }
    console.log(`${phone ? 'taps' : 'clicks'}: ${went.length}`)
    if (phone) console.log(went.join('\n'))
    await ctx.close()
  }
  await Promise.all([0, 1, 2].map(visit))
}

// Dash's bed in holiday mode: under the tree on the home page, scrolling with it,
// in the header everywhere else, and his walks between the two.
if (what === 'bed') {
  const look = async ([w, h, theme]) => {
    const page = await open(w, h, { theme, holiday: true, scale: 2 })
    const state = (s) => page.waitForFunction((n) => document.querySelector('.dash-layer')?.dataset.state === n, s, { timeout: 20000 })
    const bad = (text) => problems.push(`bed ${w}: ${text}`)
    const where = () =>
      page.evaluate(() => {
        const layer = document.querySelector('.dash-layer')
        const d = document.querySelector('.dash-sprite').getBoundingClientRect()
        const t = document.querySelector('.hol-ptree')?.getBoundingClientRect()
        return {
          tree: layer.dataset.tree === 'true',
          x: t ? (d.x + d.width * 0.49 - t.x) / t.width : null,
          y: t ? (d.y + d.height * 0.73 - t.y) / t.height : null,
          top: d.y,
          wide: document.documentElement.scrollWidth - innerWidth,
        }
      })
    const tucked = () => page.waitForFunction(() => document.querySelector('.dash-layer').dataset.tree === 'true', null, { timeout: 20000 })
    const isUnder = (p) => p.tree && Math.abs(p.x - 0.605) < 0.03 && Math.abs(p.y - 0.945) < 0.02
    await page.goto(BASE + '/', { waitUntil: 'networkidle' })
    await tucked()
    for (const at of ['start', 'center', 'end']) {
      await page.evaluate((block) => document.querySelector('.hol-ptree').scrollIntoView({ block, behavior: 'instant' }), at)
      await page.waitForTimeout(250)
      const p = await where()
      if (!isUnder(p)) bad(`he is not under the tree (${at}): ${JSON.stringify(p)}`)
      if (p.wide > 0) bad(`the page is ${p.wide}px too wide`)
    }
    await page.waitForTimeout(3000)
    await page.screenshot({ path: `${OUT}/bed-${w}.png` })
    // Woken there, he gets up on the spot; the cross sends him back.
    const before = await where()
    await page.evaluate(() => document.querySelector('.dash-sprite').click())
    await state('idle')
    // Once that frame has been drawn.
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    const up = await where()
    if (up.tree || Math.abs(up.top - before.top) > 30) bad(`waking moves him: ${before.top} to ${up.top}`)
    await state('walk')
    await page.waitForTimeout(1500)
    await page.evaluate(() => document.querySelector('.dash-hide').click())
    await tucked()
    if (!isUnder(await where())) bad('the cross does not send him back under the tree')
    // From the top of the page, where the tree is below the screen.
    await page.evaluate(() => document.querySelector('.dash-sprite').click())
    await state('idle')
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    await page.waitForTimeout(600)
    await page.evaluate(() => document.querySelector('.dash-hide').click())
    await tucked()
    if (!isUnder(await where())) bad('sent to bed from the top, he does not reach the tree')
    // Ribbon off and on at the top of the page: to the header and back, fading out
    // of the one and in at the other, without a step.
    await page.evaluate(() => {
      globalThis.dashStates = new Set()
      const layer = document.querySelector('.dash-layer')
      new MutationObserver(() => {
        globalThis.dashStates.add(layer.dataset.state)
        if (layer.dataset.fading) globalThis.dashStates.add('gone')
      }).observe(layer, { attributes: true })
    })
    const pull = async () => {
      await page.locator('.ribbon-pull__btn').focus()
      await page.keyboard.press('Enter')
    }
    const inHeader = () => page.waitForFunction(() => {
      const l = document.querySelector('.dash-layer')
      const d = document.querySelector('.dash-sprite').getBoundingClientRect()
      return l.dataset.state === 'nap' && !l.dataset.tree && d.top < 110
    }, null, { timeout: 20000 }).then(() => true, () => false)
    await pull()
    if (!(await inHeader())) bad('with the theme off he is not in the header')
    await pull()
    await tucked()
    const ways = await page.evaluate(() => [...globalThis.dashStates])
    if (ways.includes('walk')) bad('he walks to the tree')
    if (!ways.includes('gone')) bad('he does not fade on his way to the tree')
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.dash-hop')).opacity === '1', null, { timeout: 3000 }).catch(() => bad('he does not come back into sight'))
    if (!isUnder(await where())) bad('after the fade he is not under the tree')
    // Another page has no tree; back home he is under it again.
    await page.evaluate(() => document.querySelector('footer a[href="/events"]').click())
    await page.waitForURL('**/events')
    if (!(await inHeader())) bad('on another page he is not in the header')
    await page.goBack()
    await tucked()
    await page.waitForTimeout(600)
    if (!isUnder(await where())) bad('back home he is not under the tree')
    console.log(`bed ${w}: done`)
    await page.context().close()
  }
  await Promise.all([[375, 720, 'dark'], [820, 1100, 'light'], [1440, 900, 'light']].map(look))
}

// The snow's first fall: pulled on, it drifts in from the top and takes its time.
if (what === 'arrive') {
  const look = async ([w, h, theme]) => {
    const page = await open(w, h, { theme })
    await page.goto(BASE + '/', { waitUntil: 'networkidle' })
    await page.locator('.ribbon-pull__btn').focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('.hol-snow')
    const front = () =>
      page.evaluate(() => {
        const c = document.querySelector('.hol-snow')
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
        let low = 0
        let n = 0
        for (let i = 3; i < d.length; i += 4) if (d[i]) { n++; low = Math.floor(i / 4 / c.width) }
        return { low: low / c.height, n }
      })
    const seen = []
    for (const at of [1000, 2000, 3000, 8000]) {
      await page.waitForTimeout(at)
      seen.push(await front())
      await page.screenshot({ path: `${OUT}/arrive-${w}-${seen.length}.png` })
    }
    if (seen[0].low > 0.4) problems.push(`arrive ${w}: after a second the snow is already ${Math.round(seen[0].low * 100)}% down`)
    if (seen[3].low < 0.9) problems.push(`arrive ${w}: after 14 seconds it is only ${Math.round(seen[3].low * 100)}% down`)
    console.log(`arrive ${w}: ${seen.map((s) => `${Math.round(s.low * 100)}%`).join(', ')} down after 1, 3, 6 and 14 s`)
    await page.context().close()
  }
  await Promise.all([[375, 720, 'light'], [820, 1100, 'dark'], [1440, 900, 'light']].map(look))
}

// Scrolling changes nothing about the snow: no flake moves with the page or
// fades for the words going by, then or at rest. The hero's stars, which do
// scroll, are away.
if (what === 'scroll') {
  const look = async ([w, h, theme]) => {
    const page = await open(w, h, { theme, holiday: true })
    await page.addInitScript(() => {
      globalThis.frames = []
      const P = CanvasRenderingContext2D.prototype
      const { drawImage, clearRect } = P
      const snow = (g) => g.canvas.classList.contains('hol-snow')
      P.clearRect = function (...a) {
        if (snow(this)) frames.push({ page: scrollY, top: this.canvas.getBoundingClientRect().top, flakes: [] })
        return clearRect.apply(this, a)
      }
      P.drawImage = function (img, x, y, fw, fh) {
        const m = this.getTransform()
        if (snow(this)) frames.at(-1)?.flakes.push([m.f / Math.hypot(m.a, m.b) + (m.b ? 0 : y + fh / 2), this.globalAlpha])
        return drawImage.apply(this, arguments)
      }
    })
    await page.goto(BASE + '/', { waitUntil: 'networkidle' })
    await page.waitForSelector('.hol-snow')
    await page.waitForTimeout(14000) // the first fall is over
    const stars = await page.evaluate(() => {
      const c = document.querySelector('#home canvas')
      return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v)
    })
    if (stars) problems.push(`scroll ${w}: the hero's stars are still out`)
    await page.mouse.move(w / 2, h / 2)
    await page.waitForTimeout(2000)
    await page.evaluate(() => { frames.length = 0 })
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(0, 60)
      await page.waitForTimeout(40)
    }
    const seen = await page.evaluate(() => {
      let faded = 0
      let moved = 0
      let scrolled = 0
      for (let i = 1; i < frames.length; i++) {
        const [a, b] = [frames[i - 1], frames[i]]
        if (a.page === b.page) continue
        scrolled++
        if (Math.abs(b.top) > 0.5) moved++
        if (a.flakes.length !== b.flakes.length) continue
        b.flakes.forEach(([y, alpha], k) => {
          if (Math.abs(alpha - a.flakes[k][1]) > 0.001) faded++
          const fell = y - a.flakes[k][0]
          if ((fell < -1 || fell > 8) && Math.abs(fell) < innerHeight / 2) moved++
        })
      }
      return { faded, moved, scrolled, page: Math.round(scrollY) }
    })
    console.log(`scroll ${w}: ${seen.scrolled} frames of scrolling to ${seen.page}px, ${seen.faded} fades, ${seen.moved} jumps`)
    if (seen.scrolled < 20) problems.push(`scroll ${w}: the page hardly scrolled`)
    if (seen.faded) problems.push(`scroll ${w}: flakes fade as the page scrolls`)
    if (seen.moved) problems.push(`scroll ${w}: flakes move with the page`)
    await page.waitForTimeout(2500)
    const changed = await page.evaluate(() => frames.at(-1).flakes.filter(([, a], k) => Math.abs(a - frames[0].flakes[k][1]) > 0.001).length)
    if (changed) problems.push(`scroll ${w}: ${changed} flakes changed for what is on the page`)
    await page.screenshot({ path: `${OUT}/scroll-${w}.png` })
    await page.context().close()
  }
  await Promise.all([[375, 720, 'light'], [820, 1100, 'dark'], [1440, 900, 'light']].map(look))
}

// The bank under the tree grows as snow falls past it, and it snows down the
// whole of the page, however it is scrolled, moving or still.
if (what === 'drift') {
  const look = async ([w, h, theme, reducedMotion]) => {
    const page = await open(w, h, { theme, holiday: true })
    if (reducedMotion) await page.emulateMedia({ reducedMotion: 'reduce' })
    const name = `drift ${w}${reducedMotion ? ' still' : ''}`
    await page.goto(BASE + '/', { waitUntil: 'networkidle' })
    await page.waitForSelector('.hol-drift canvas')
    const to = (share) =>
      page.evaluate((s) => {
        const r = document.querySelector('.hol-drift').getBoundingClientRect()
        scrollTo({ top: r.bottom + scrollY - innerHeight * s, behavior: 'instant' })
      }, share)
    const read = () =>
      page.evaluate(() => {
        const count = (c, y0 = 0) => {
          const at = Math.round(y0 * (c.height / c.clientHeight))
          if (at >= c.height) return 0
          const d = c.getContext('2d').getImageData(0, at, c.width, c.height - at).data
          let n = 0
          for (let i = 3; i < d.length; i += 4) if (d[i]) n++
          return n
        }
        const floor = document.querySelector('.hol-drift').getBoundingClientRect().bottom
        const snow = document.querySelector('.hol-snow')
        const from = Math.max(0, floor)
        return {
          bank: count(document.querySelector('.hol-drift canvas')),
          above: floor > 0 ? count(snow) : 0,
          below: innerHeight <= from + 1 ? 0 : count(snow, from + 1),
          wide: document.documentElement.scrollWidth - innerWidth,
        }
      })
    await to(0.7)
    await page.waitForTimeout(reducedMotion ? 400 : 14000) // the first fall
    const first = await read()
    await page.screenshot({ path: `${OUT}/${name.replaceAll(' ', '-')}.png` })
    if (!first.bank) problems.push(`${name}: there is no bank`)
    if (!first.above) problems.push(`${name}: no snow falls above the bank`)
    if (!first.below) problems.push(`${name}: no snow falls below the bank`)
    if (first.wide > 0) problems.push(`${name}: the page is ${first.wide}px too wide`)
    await page.waitForTimeout(reducedMotion ? 400 : 8000)
    const second = await read()
    if (reducedMotion ? second.bank !== first.bank : second.bank <= first.bank) problems.push(`${name}: the bank went from ${first.bank} to ${second.bank}`)
    // All the way down the page: snow in each third of the screen, and nothing
    // solid painted over the whole width in front of it.
    const thin = await page.evaluate(async () => {
      const snow = document.querySelector('.hol-snow')
      const bare = []
      const end = document.documentElement.scrollHeight - innerHeight
      for (let y = 0; y <= end; y += innerHeight) {
        scrollTo({ top: y, behavior: 'instant' })
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        for (const part of [0, 1, 2]) {
          const d = snow.getContext('2d').getImageData(0, Math.floor((snow.height * part) / 3), snow.width, Math.floor(snow.height / 3)).data
          let n = 0
          for (let i = 3; i < d.length; i += 4) if (d[i]) n++
          if (!n) bare.push(`none at ${y} in third ${part + 1}`)
        }
        for (const el of document.elementsFromPoint(3, innerHeight / 2)) {
          const c = getComputedStyle(el).backgroundColor
          if (el.matches('main section, main > div') && !/, 0\)$|transparent/.test(c)) bare.push(`#${el.id} hides it at ${y}`)
        }
      }
      return bare
    })
    if (thin.length) problems.push(`${name}: ${thin.slice(0, 4).join('; ')}`)
    // A scroll does not move it: the same picture just before and just after.
    const kept = await page.evaluate(async () => {
      const snow = document.querySelector('.hol-snow')
      const next = () => new Promise((r) => requestAnimationFrame(r))
      const shape = () => {
        const d = snow.getContext('2d').getImageData(0, 0, snow.width, snow.height).data
        return Uint8Array.from({ length: d.length / 4 }, (_, i) => (d[i * 4 + 3] ? 1 : 0))
      }
      scrollTo({ top: 300, behavior: 'instant' })
      await next()
      const a = shape()
      scrollTo({ top: 700, behavior: 'instant' })
      await next()
      const b = shape()
      let both = 0
      let one = 0
      for (let i = 0; i < a.length; i++) {
        one += a[i]
        both += a[i] & b[i]
      }
      return both / one
    })
    if (kept < 0.8) problems.push(`${name}: scrolling moves the snow (${Math.round(kept * 100)}% stays)`)
    // It snows on the home page and nowhere else.
    await page.evaluate(() => document.querySelector('footer a[href="/events"]').click())
    await page.waitForURL('**/events')
    const gone = await page.waitForSelector('.hol-snow', { state: 'detached', timeout: 5000 }).then(() => true, () => false)
    if (!gone) problems.push(`${name}: it snows on another page`)
    if (!(await page.evaluate(() => document.documentElement.dataset.holiday === 'on'))) problems.push(`${name}: the theme is off on another page`)
    await page.goBack()
    const back = await page.waitForSelector('.hol-snow', { state: 'attached', timeout: 5000 }).then(() => true, () => false)
    if (!back) problems.push(`${name}: no snow back on the home page`)
    console.log(`${name}: ${first.bank} to ${second.bank} pixels of snow`)
    await page.context().close()
  }
  await Promise.all([[375, 720, 'dark'], [820, 1100, 'light'], [1440, 900, 'light'], [1440, 900, 'dark', true]].map(look))
}

// What the portal's switch does to the public site: nothing of the theme is there
// unless it is on offer today, whatever the visitor chose before.
if (what === 'offer') {
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)
  const cases = [
    ['off', { on: false }, false],
    ['waiting', { on: true, from: day(3) }, false],
    ['over', { on: true, until: day(-3) }, false],
    ['on', { on: true }, true],
    ['within', { on: true, from: day(-3), until: day(3) }, true],
  ]
  await Promise.all(
    cases.map(async ([name, value, shown], i) => {
      const page = await open([375, 820, 1440][i % 3], 900, { holiday: true, offer: { value } })
      await page.goto(BASE + '/', { waitUntil: 'networkidle' })
      await page.waitForTimeout(2500)
      const seen = await page.evaluate(() => ({
        ribbon: Boolean(document.querySelector('.ribbon-pull__btn')),
        link: [...document.querySelectorAll('footer button')].some((b) => /holiday mode/.test(b.textContent)),
        tree: Boolean(document.querySelector('.hol-ptree')),
        snow: Boolean(document.querySelector('.hol-snow')),
        lights: Boolean(document.querySelector('.hol-bulb')),
        dash: getComputedStyle(document.querySelector('.dash-sprite')).backgroundImage.includes('christmas'),
      }))
      const wrong = Object.keys(seen).filter((k) => seen[k] !== shown)
      if (wrong.length) problems.push(`offer ${name}: ${wrong.join(', ')} ${shown ? 'missing' : 'still there'}`)
      console.log(`offer ${name}: ${shown ? 'all there' : 'nothing there'}`)
      await page.context().close()
    }),
  )
}

// The portal's page, with a made-up session: who gets it, and what it saves.
if (what === 'portal') {
  const { installSample } = await import('./portal-sample.mjs')
  const holds = (level, committee, title) => [{ id: 'a1', status: 'active', position: { id: 'p1', key: 'x', title, short_title: title, level, can_assign_tasks: true, committee }, term: { id: 't1', label: '2026-27', is_current: true } }]
  const pnsd = { id: 'c-pnsd', slug: 'pnsd', abbr: 'PNSD', name: 'Publications Support Division' }
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)
  const visit = async (width, theme, assignments) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme })
    await installSample(ctx, theme)
    const db = { value: { on: false, from: null, until: null }, writes: [], fail: false }
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
    await ctx.route('**/rest/v1/assignments*', (route) => (route.request().method() === 'GET' ? route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(assignments) }) : route.fallback()))
    await ctx.route('**/rest/v1/site_settings*', (route) => {
      const req = route.request()
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
      if (req.method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify([{ key: 'holidayMode', value: db.value }]) })
      if (db.fail) return route.fulfill({ status: 403, contentType: 'application/json', headers: cors, body: JSON.stringify({ code: '42501', message: 'new row violates row-level security policy' }) })
      db.value = req.postDataJSON().value
      db.writes.push(db.value)
      return route.fulfill({ status: 201, contentType: 'application/json', headers: cors, body: JSON.stringify({ key: 'holidayMode', value: db.value }) })
    })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => problems.push(`portal ${width} error: ${e.message}`))
    await page.goto(BASE + '/portal/content/holiday', { waitUntil: 'networkidle' })
    return { page, db }
  }
  const run = async ([who, width, theme, assignments]) => {
    const name = `portal ${who} ${width}`
    const { page, db } = await visit(width, theme, assignments)
    const phase = (p) => page.waitForSelector(`[data-holiday-state="${p}"]`, { timeout: 6000 }).then(() => true, () => problems.push(`${name}: never says ${p}`))
    const link = await page.locator('nav[aria-label="Portal"] a[href="/portal/content"]').count()
    if (who === 'member' || who === 'cbsd') {
      if (await page.getByRole('switch').count()) problems.push(`${name}: gets the page`)
      await page.goto(BASE + '/portal/content', { waitUntil: 'networkidle' })
      if (await page.locator('a[href="/portal/content/holiday"]').count()) problems.push(`${name}: gets the card`)
      await page.context().close()
      return console.log(`${name}: turned away`)
    }
    if (!link) problems.push(`${name}: no Site content link in the header`)
    // Reached the way people reach it: from its card in the list.
    await page.goto(BASE + '/portal/content', { waitUntil: 'networkidle' })
    await page.screenshot({ path: `${OUT}/portal-list-${who}-${width}.png`, fullPage: true })
    await page.locator('main a[href="/portal/content/holiday"]').click()
    const same = (want) => JSON.stringify(db.value) === JSON.stringify(want) || problems.push(`${name}: saved ${JSON.stringify(db.value)}, not ${JSON.stringify(want)}`)
    await phase('off')
    await page.getByRole('switch').click()
    await phase('on')
    same({ on: true, from: null, until: null })
    // Dates: the wrong way round, then days to come, then running now.
    await page.fill('#holiday-from', day(9))
    await page.fill('#holiday-until', day(5))
    await page.getByRole('button', { name: 'Save dates' }).click()
    await page.getByText('The last day is before the first day.').waitFor({ timeout: 4000 })
    if (db.writes.length !== 1) problems.push(`${name}: dates the wrong way round were saved`)
    await page.fill('#holiday-until', day(20))
    await page.getByRole('button', { name: 'Save dates' }).click()
    await phase('waiting')
    same({ on: true, from: day(9), until: day(20) })
    await page.screenshot({ path: `${OUT}/portal-${who}-${width}.png`, fullPage: true })
    // Off keeps the dates, and the button brings them back.
    await page.getByRole('switch').click()
    await phase('off')
    same({ on: false, from: day(9), until: day(20) })
    await page.getByRole('button', { name: 'Turn on for these dates' }).click()
    await phase('waiting')
    // A save that is refused says so and changes nothing.
    db.fail = true
    await page.getByRole('switch').click()
    await page.locator('[role="alert"], .text-danger').first().waitFor({ timeout: 8000 }).catch(() => problems.push(`${name}: a refused save says nothing`))
    if ((await page.getByRole('switch').getAttribute('aria-checked')) !== 'true') problems.push(`${name}: a refused save moved the switch`)
    db.fail = false
    // Past its last day: off by itself, and switched on again without the old dates.
    db.value = { on: true, from: day(-20), until: day(-2) }
    await page.reload({ waitUntil: 'networkidle' })
    await phase('over')
    if ((await page.getByRole('switch').getAttribute('aria-checked')) !== 'false') problems.push(`${name}: the switch is still on after the last day`)
    await page.getByRole('switch').click()
    await phase('on')
    same({ on: true, from: null, until: null })
    console.log(`${name}: done`)
    await page.context().close()
  }
  await Promise.all(
    [
      ['eb', 1440, 'light', holds('eb', null, 'President')],
      ['pnsd', 375, 'dark', holds('officer', pnsd, 'Division Director')],
      ['pnsd', 820, 'light', holds('officer', pnsd, 'Division Director')],
      ['cbsd', 1440, 'light', holds('officer', { ...pnsd, id: 'c-cbsd', slug: 'cbsd', abbr: 'CBSD' }, 'Division Director')],
      ['member', 375, 'light', []],
    ].map(run),
  )
}

if (what === 'pages') {
  const routes = ['/', ...['scope', 'score', 'scome', 'scorp', 'scoph', 'scora', 'psd', 'pnsd', 'cbsd', 'rsd'].map((c) => `/committees/${c}`), '/exchange/outgoings', '/exchange/join', '/merch', '/gallery', '/events', '/magazine', '/sorting', '/members', '/contact', '/constitution']
  const only = process.argv[3]
  for (const theme of ['light', 'dark']) {
    for (const [w, h] of [[390, 844], [820, 1100], [1440, 900]]) {
      const page = await open(w, h, { theme, holiday: true })
      for (const path of routes) {
        if (only && !(only === '/' ? path === '/' : path.startsWith(only))) continue
        await page.goto(BASE + path, { waitUntil: 'networkidle' })
        await page.waitForTimeout(1600)
        const name = path === '/' ? 'home' : path.slice(1).replace(/\//g, '-')
        await page.screenshot({ path: `${OUT}/page-${theme}-${w}-${name}.png` })
        const clear = await clearance(page)
        if (!(clear >= 0)) problems.push(`${name} ${theme} ${w}: the bulbs cover its first line by ${-clear}px`)
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        if (over > 0) problems.push(`${name} ${theme} ${w}: page is ${over}px wider than the screen`)
      }
      await page.context().close()
    }
  }
}

await browser.close()
console.log(problems.length ? problems.join('\n') : 'no problems')
