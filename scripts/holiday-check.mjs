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
        await page.screenshot({ path: `${OUT}/ribbon-${name}.png`, clip: { x: 0, y: 0, width: w, height: 300 } })
        const box = await page.locator('.ribbon-pull__btn').boundingBox()
        // Does it sit on any control of the bar?
        const hit = await page.evaluate(() => {
          const r = document.querySelector('.ribbon-pull__swing').getBoundingClientRect()
          return [...document.querySelectorAll('header nav a, header nav button')]
            .filter((el) => el.getClientRects().length)
            .filter((el) => {
              const b = el.getBoundingClientRect()
              return b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top
            })
            .map((el) => el.textContent.trim() || el.getAttribute('aria-label'))
        })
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
          await page.mouse.move(cx, box.y + 40)
          await page.mouse.down()
          await page.mouse.move(cx - 6, box.y + 140, { steps: 12 })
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

await browser.close()
console.log(problems.length ? problems.join('\n') : 'no problems')
