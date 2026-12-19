import { useEffect } from 'react'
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
  useEffect(() => {
    const root = document.documentElement
    root.dataset.holiday = leaving ? 'leaving' : 'on'
    return () => {
      delete root.dataset.holiday
    }
  }, [leaving])
  useEffect(() => watchTilt(TILTS), [])
  return home ? <SnowCanvas /> : null
}
