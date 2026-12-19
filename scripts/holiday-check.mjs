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

async function open(width, height, { theme = 'light', holiday = false, wake = false, scale = 1 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale })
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
        const bulbs = [...document.querySelectorAll('.hol-bulb__body')].map((b) => b.getBoundingClientRect().bottom)
        const line = document.querySelector('#home > .container-prose > p')
        return bulbs.length && line ? line.getBoundingClientRect().top - Math.max(...bulbs) : null
      })
      console.log(`${theme} ${w}: first line is ${gap === null ? '?' : Math.round(gap)}px below the bulbs`)
      if (gap === null || gap < 0) problems.push(`shell ${theme} ${w}: the lights cover the hero's first line`)
      if (w === 1440) {
        await page.screenshot({ path: `${OUT}/shell-${theme}-bar.png`, clip: { x: 700, y: 60, width: 740, height: 150 } })
        const nap = await page.locator('.dash-sprite').boundingBox()
        if (nap) await page.screenshot({ path: `${OUT}/shell-${theme}-dash-nap.png`, clip: { x: nap.x - 20, y: nap.y - 20, width: nap.width + 40, height: nap.height + 40 } })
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
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        if (over > 0) problems.push(`${name} ${theme} ${w}: page is ${over}px wider than the screen`)
      }
      await page.context().close()
    }
  }
}

await browser.close()
console.log(problems.length ? problems.join('\n') : 'no problems')
