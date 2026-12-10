import { useEffect } from 'react'
import SnowCanvas from './SnowCanvas.jsx'
import { watchTilt } from './tilt.js'

// What leans in perspective under the pointer while the theme is on: the
// pieces that ask to (.hol-tilt), the gallery's photos, and the home page's
// people and committee cards.
const TILTS = '.hol-tilt, .hol-pin, #board .reveal > article, #board .reveal > a, #officials a.group'

// What every public page gets while the theme is on: the snow behind the page,
// and a mark on <html> that the seasonal styles hang from (holiday.css).
export default function HolidayShell({ leaving }) {
  useEffect(() => {
    const root = document.documentElement
    root.dataset.holiday = leaving ? 'leaving' : 'on'
    return () => {
      delete root.dataset.holiday
    }
  }, [leaving])
  useEffect(() => watchTilt(TILTS), [])
  return <SnowCanvas />
}
