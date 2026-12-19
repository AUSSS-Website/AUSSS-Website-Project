import { setHolidayActive, useHolidayActive, useHolidayOffered } from '../../lib/holiday.js'

// The footer's link for the holiday theme: the same switch as the ribbon, as
// plain text, for anyone who would not find or could not pull the ribbon.
function Toggle({ className }) {
  const active = useHolidayActive()
  return (
    <button type="button" onClick={() => setHolidayActive(!active)} className={className}>
      {active ? 'Turn off holiday mode' : 'Turn on holiday mode'}
    </button>
  )
}

export default function HolidayToggle({ className = '' }) {
  return useHolidayOffered() ? <Toggle className={className} /> : null
}
