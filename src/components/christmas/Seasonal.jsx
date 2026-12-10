import { lazy, Suspense, useEffect, useState } from 'react'
import { CHRISTMAS_FEATURE_ENABLED } from './flag.js'
import { useHolidayActive } from '../../lib/holiday.js'

// One seasonal piece in a page: <Seasonal name="tree" />. It draws nothing,
// and downloads nothing, until the visitor has pulled the ribbon; then every
// piece comes from one chunk (pieces.jsx), fetched once. When the theme is
// packed away the piece stays for half a second with `leaving` set, so it can
// fade before it goes.
//
// The pre-rendered page and the first render in the browser are always the
// plain page (the store's server snapshot is "off"), so hydration never meets
// a piece, and a piece must never take room in the layout above the fold.

let loading = null
const loadPieces = () => (loading ??= import('./pieces.jsx'))
const cache = new Map()
function piece(name) {
  if (!cache.has(name)) {
    cache.set(
      name,
      lazy(() => loadPieces().then((m) => ({ default: m[name] }))),
    )
  }
  return cache.get(name)
}

const LEAVE_MS = 520

function useStage() {
  const active = useHolidayActive()
  const [stage, setStage] = useState('off')
  useEffect(() => {
    if (active) {
      setStage('on')
      return undefined
    }
    setStage((s) => (s === 'on' ? 'leaving' : s))
    const t = setTimeout(() => setStage('off'), LEAVE_MS)
    return () => clearTimeout(t)
  }, [active])
  return stage
}

function Slot({ name, fallback = null, ...props }) {
  const stage = useStage()
  if (stage === 'off') return null
  const Piece = piece(name)
  return (
    <Suspense fallback={fallback}>
      <Piece leaving={stage === 'leaving'} {...props} />
    </Suspense>
  )
}

export default function Seasonal(props) {
  return CHRISTMAS_FEATURE_ENABLED ? <Slot {...props} /> : null
}
