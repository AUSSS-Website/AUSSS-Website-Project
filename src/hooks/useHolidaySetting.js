import { useEffect } from 'react'
import { applyHolidaySetting, checkHolidayDates } from '../lib/holiday.js'
import { HOLIDAY_KEY } from '../lib/holidaySchedule.js'
import { useSiteSettings } from './useSiteSettings.js'

// Hands the portal's holiday mode setting to the theme (src/lib/holiday.js).
// Layout.jsx calls it once for the whole public site. A tab left open over the
// first or the last day catches up when the reader comes back to it.
export default function useHolidaySetting() {
  const value = useSiteSettings().settings[HOLIDAY_KEY]
  useEffect(() => applyHolidaySetting(value), [value])
  useEffect(() => {
    document.addEventListener('visibilitychange', checkHolidayDates)
    return () => document.removeEventListener('visibilitychange', checkHolidayDates)
  }, [])
}
