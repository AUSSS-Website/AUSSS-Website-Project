import { isoToCairoDate } from './eventTime.js'

// When holiday mode is offered to visitors: the site setting `holidayMode`,
// edited at /portal/content/holiday (src/portal/pages/content/HolidayPage.jsx).
//
//   { on: true, from: '2026-12-10', until: '2027-01-07' }
//
// `on` is the switch. `from` and `until` are days in Cairo, both included, and
// either may be null: no first day means at once, no last day means until
// somebody switches it off. While it is not offered, the ribbon, the footer's
// link and everything they unwrap are gone for everybody.

export const HOLIDAY_KEY = 'holidayMode'

const day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)

export function readHoliday(value) {
  const v = value && typeof value === 'object' ? value : {}
  return { on: v.on === true, from: day(v.from), until: day(v.until) }
}

export const cairoToday = () => isoToCairoDate(new Date().toISOString())

// 'off'      switched off
// 'waiting'  switched on, and its first day is still to come
// 'on'       visitors have it today
// 'over'     its last day has passed, so it has turned itself off
export function holidayPhase(value, today = cairoToday()) {
  const { on, from, until } = readHoliday(value)
  if (!on) return 'off'
  if (until && today > until) return 'over'
  if (from && today < from) return 'waiting'
  return 'on'
}

// What is wrong with the dates typed in the portal, or ''.
export function holidayDatesProblem(from, until, today = cairoToday()) {
  if (from && until && until < from) return 'The last day is before the first day.'
  if (until && until < today) return 'The last day has already passed.'
  return ''
}
