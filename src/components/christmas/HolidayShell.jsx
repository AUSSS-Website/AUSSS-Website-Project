import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import SnowCanvas from './SnowCanvas.jsx'
import { watchTilt } from './tilt.js'

// What leans in perspective under the pointer while the theme is on: the
// pieces that ask to (.hol-tilt), the gallery's photos, and the home page's
// people and committee cards.
const TILTS = '.hol-tilt, .hol-pin, #board .reveal > article, #board .reveal > a, #officials a.group'

// What every public page gets while the theme is on: a mark on <html> that the
// seasonal styles hang from (holiday.css). The snow falls on the home page only.
export default function HolidayShell({ leaving }) {
  const home = useLocation().pathname === '/'
  // The snow's fall from the top happens once: not again when the page turns light
  // or dark, nor on coming back to the home page, where it is already snowing.
  const snowed = useRef(false)
  useEffect(() => {
    const root = document.documentElement
    root.dataset.holiday = leaving ? 'leaving' : 'on'
    return () => {
      delete root.dataset.holiday
    }
  }, [leaving])
  useEffect(() => watchTilt(TILTS), [])
  return home ? <SnowCanvas arrived={snowed} /> : null
}
