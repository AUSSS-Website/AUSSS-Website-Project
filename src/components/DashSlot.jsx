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

  // Sent away by the cross over him: a note says how to call him back, and
  // offers to there and then, for NOTE_SHOWS_MS (longer while the pointer or
  // the keyboard is on it).
  const [note, setNote] = useState(false)
  const [holding, setHolding] = useState(false)
  useEffect(() => {
    if (!note || holding) return undefined
    const id = setTimeout(() => setNote(false), NOTE_SHOWS_MS)
    return () => clearTimeout(id)
  }, [note, holding])

  if (!quiet || !on) return null
  if (hidden) {
    if (!note) return null
    return (
      <div
        role="status"
        className="fixed print:hidden bottom-4 left-4 z-30 flex max-w-[calc(100vw-2rem)] flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-line/20 bg-page px-4 py-2.5 text-sm text-ink shadow-md"
        onPointerEnter={() => setHolding(true)}
        onPointerLeave={() => setHolding(false)}
        onFocus={() => setHolding(true)}
        onBlur={() => setHolding(false)}
      >
        <span>Dash has wandered off. You can call him back from the footer any time.</span>
        <button
          type="button"
          onClick={() => {
            setNote(false)
            setDashHidden(false)
          }}
          className="font-semibold underline underline-offset-2 hover:no-underline"
        >
          Bring him back
        </button>
      </div>
    )
  }
  return (
    <Suspense fallback={null}>
      <Dash
        onSendAway={() => {
          setHolding(false)
          setNote(true)
          setDashHidden(true)
        }}
      />
    </Suspense>
  )
}

const NOTE_SHOWS_MS = 8000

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
