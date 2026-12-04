import { lazy, Suspense, useEffect, useState } from 'react'
import { useSiteSettings } from '../hooks/useSiteSettings.js'
import { setDashHidden, useDashHidden } from '../lib/dash.js'

// Dash's place in the public layout. He is not part of the page that is
// pre-rendered or of the first bundle: his code and his picture are fetched
// once the browser has a quiet moment after the page is up, so he costs the
// first paint nothing.
//
// He shows unless the Executive Board has switched him off for everyone
// (site setting `dashRoams`) or this visitor has sent him away (the footer's
// link, src/lib/dash.js).
const Dash = lazy(() => import('./Dash.jsx'))

export default function DashSlot() {
  const on = useSiteSettings().settings.dashRoams !== false
  const hidden = useDashHidden()
  const [quiet, setQuiet] = useState(false)

  useEffect(() => {
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(() => setQuiet(true), { timeout: 4000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(() => setQuiet(true), 1500)
    return () => clearTimeout(id)
  }, [])

  if (!quiet || !on || hidden) return null
  return (
    <Suspense fallback={null}>
      <Dash />
    </Suspense>
  )
}

// The footer's link that sends Dash away or calls him back. Nothing shows
// while the Executive Board has him switched off.
export function DashToggle({ className = '' }) {
  const on = useSiteSettings().settings.dashRoams !== false
  const hidden = useDashHidden()
  if (!on) return null
  return (
    <button type="button" onClick={() => setDashHidden(!hidden)} className={className}>
      {hidden ? 'Show Dash, our mascot' : 'Hide Dash, our mascot'}
    </button>
  )
}
