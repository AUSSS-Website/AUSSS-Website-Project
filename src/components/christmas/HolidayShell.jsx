import { useEffect } from 'react'
import SnowCanvas from './SnowCanvas.jsx'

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
  return <SnowCanvas />
}
