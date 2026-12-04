import { useSyncExternalStore } from 'react'

// Whether this visitor has sent Dash away. Kept in this browser only
// (localStorage), like the theme: the footer's link and the cross that shows
// over him both set it, and Layout's slot reads it.
//
// Pages are pre-rendered in Node, where there is no storage, so it is read
// the first time a browser asks and not when this file loads.

const STORAGE_KEY = 'ausss-dash'

let hidden = null
function isHidden() {
  if (hidden === null) {
    try {
      hidden = localStorage.getItem(STORAGE_KEY) === 'off'
    } catch {
      hidden = false
    }
  }
  return hidden
}

const listeners = new Set()
function subscribe(cb) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function setDashHidden(next) {
  hidden = next === true
  try {
    if (hidden) localStorage.setItem(STORAGE_KEY, 'off')
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* the choice then lasts until the page is closed */
  }
  listeners.forEach((cb) => cb())
}

export function useDashHidden() {
  return useSyncExternalStore(subscribe, isHidden, () => false)
}
