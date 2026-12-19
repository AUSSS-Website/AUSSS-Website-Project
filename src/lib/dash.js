import { useSyncExternalStore } from 'react'

// Where this visitor has put Dash:
//   'nap' he sleeps in the header (on the home page in holiday mode, under the
//         Christmas tree) until someone taps him. Every visit starts
//         here, on every screen, and the cross over him sends him back;
//   'on'  woken by a tap: he roams the page, on every page of this tab, until
//         the tab is closed (sessionStorage) or the cross sends him to bed;
//   'off' the footer's link sent him away altogether. Kept in this browser
//         (localStorage), like the theme, until the link brings him back.
// The footer's link and the cross set it, and Layout's slot and Dash read it.
//
// Pages are pre-rendered in Node, where there is no storage, so it is read
// the first time a browser asks and not when this file loads.

const STORAGE_KEY = 'ausss-dash'

function store(kind) {
  try {
    return window[kind]
  } catch {
    return null // storage switched off: the choice lasts until the page closes
  }
}

let mode = null
function readMode() {
  if (mode === null) {
    mode = 'nap'
    try {
      const local = store('localStorage')
      const kept = local?.getItem(STORAGE_KEY)
      // Earlier versions kept 'nap' and 'on' here for good; only 'off' stays.
      if (kept && kept !== 'off') local.removeItem(STORAGE_KEY)
      if (kept === 'off') mode = 'off'
      else if (store('sessionStorage')?.getItem(STORAGE_KEY) === 'on') mode = 'on'
    } catch {
      /* asleep, the default */
    }
  }
  return mode
}

const listeners = new Set()
function subscribe(cb) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

function setMode(next) {
  mode = next
  try {
    const local = store('localStorage')
    const session = store('sessionStorage')
    if (next === 'off') local?.setItem(STORAGE_KEY, 'off')
    else local?.removeItem(STORAGE_KEY)
    if (next === 'on') session?.setItem(STORAGE_KEY, 'on')
    else session?.removeItem(STORAGE_KEY)
  } catch {
    /* the choice then lasts until the page is closed */
  }
  listeners.forEach((cb) => cb())
}

export const dashMode = () => readMode()

// Sent away altogether (the footer's link), or back: asleep in the header,
// where every visit starts.
export function setDashHidden(next) {
  setMode(next === true ? 'off' : 'nap')
}

// Off to bed in the header (the cross), or up again (a click on him).
export function setDashNapping(next) {
  setMode(next === true ? 'nap' : 'on')
}

export function useDashHidden() {
  return useSyncExternalStore(subscribe, () => readMode() === 'off', () => false)
}
