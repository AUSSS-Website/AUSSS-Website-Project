import { describe, expect, it } from 'vitest'
import { LOST_PROMPTS, PAGE_PROMPTS, promptsFor } from './dashPages.js'

// Every public page Dash walks on (the routes in App.jsx under Layout).
const PAGES = [
  '/',
  ...['scope', 'score', 'scome', 'scoph', 'scorp', 'scora', 'psd', 'pnsd', 'cbsd', 'rsd'].map((s) => `/committees/${s}`),
  '/contact',
  '/exchange',
  '/exchange/outgoings',
  '/exchange/incomings',
  '/exchange/join',
  '/exchange/share',
  '/gallery',
  '/gallery/archive',
  '/gallery/some-album',
  '/events',
  '/events/archive',
  '/events/some-event',
  '/join',
  '/sorting',
  '/ifmsa',
  '/ifmsa/history',
  '/magazine',
  '/merch',
  '/merch/checkout',
  '/members',
  '/constitution',
  '/privacy',
]

describe('promptsFor', () => {
  it.each(PAGES)('%s has at least two lines of its own', (path) => {
    const lines = promptsFor(path)
    expect(lines).not.toBe(LOST_PROMPTS)
    expect(lines.length).toBeGreaterThanOrEqual(2)
  })

  it('gives each committee its own lines', () => {
    expect(promptsFor('/committees/scope')).not.toBe(promptsFor('/committees/score'))
    expect(promptsFor('/committees/psd')).not.toBe(promptsFor('/committees/pnsd'))
  })

  it('does not take /exchange/... for the exchange page itself', () => {
    expect(promptsFor('/exchange/outgoings')).not.toBe(promptsFor('/exchange'))
  })

  it('has the lost lines for an address it does not know', () => {
    expect(promptsFor('/no-such-page')).toBe(LOST_PROMPTS)
  })

  it.each(PAGES)('no line on %s links to the page it is on', (path) => {
    for (const line of promptsFor(path)) expect(line.to).not.toBe(path)
  })

  it('keeps to the site copy style (no em-dashes)', () => {
    const all = [...PAGE_PROMPTS.flatMap((r) => r.lines), ...LOST_PROMPTS]
    for (const line of all) expect(line.text).not.toMatch(/—/)
  })
})
