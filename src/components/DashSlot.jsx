import { lazy, Suspense, useEffect, useState } from 'react'
import { useSiteSettings } from '../hooks/useSiteSettings.js'
import { setDashHidden, useDashHidden } from '../lib/dash.js'
import { holidayActive } from '../lib/holiday.js'
import sheetUrl from '../assets/mascot/dash-sprites.png'
import christmasUrl from '../assets/christmas/dash-christmas.png'

// Dash's place in the public layout. He is not part of the page that is
// pre-rendered or of the first bundle: right after the page has drawn, his
// code and his picture are fetched side by side (both small: about 10 KB of
// script and 91 KB of picture), and he shows once both are in and the picture
// is decoded, so his first frame never waits on either.
//
// He shows unless the Executive Board has switched him off for everyone
// (site setting `dashRoams`) or this visitor has sent him away (the footer's
// link, src/lib/dash.js). A visitor who has sent him away downloads nothing.
let loading = null
function loadDash() {
  loading ??= Promise.all([
    import('./Dash.jsx'),
    new Promise((resolve) => {
      const sheet = new Image()
      sheet.src = holidayActive() ? christmasUrl : sheetUrl
      // A failed decode is no reason to hold him back: Dash.jsx loads the
      // sheet again and shows him when it arrives.
      sheet.decode().then(resolve, resolve)
    }),
  ]).then(([module]) => module)
  return loading
}
const Dash = lazy(loadDash)

export default function DashSlot() {
  const on = useSiteSettings().settings.dashRoams !== false
  const hidden = useDashHidden()
  // False for the first render, so hydrating the pre-rendered page never
  // waits on him; true as soon as that render is on the screen.
  const [drawn, setDrawn] = useState(false)
  useEffect(() => setDrawn(true), [])

  if (!drawn || !on || hidden) return null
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
