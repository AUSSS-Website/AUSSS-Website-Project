import { useSyncExternalStore } from 'react'

// Where this visitor has put Dash. Kept in this browser only (localStorage),
// like the theme:
//   'nap' he sleeps in the header until someone clicks him. Where he starts
//         for a visitor with nothing saved, and where the cross over him
//         sends him back to;
//   'on'  woken by a click: he roams the page, on every page and visit
//         after, until the cross sends him to bed again;
//   'off' the footer's link sent him away altogether.
// The footer's link and the cross set it, and Layout's slot and Dash read it.
//
// Pages are pre-rendered in Node, where there is no storage, so it is read
// the first time a browser asks and not when this file loads.

const STORAGE_KEY = 'ausss-dash'

let mode = null
function readMode() {
  if (mode === null) {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      mode = saved === 'off' || saved === 'on' ? saved : 'nap'
    } catch {
      mode = 'nap'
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
    // Nothing saved means asleep in the header, so that is what is removed.
    if (next === 'nap') localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, next)
  } catch {
    /* the choice then lasts until the page is closed */
  }
  listeners.forEach((cb) => cb())
}

export const dashMode = () => readMode()

// Sent away altogether (the footer's link), or back.
export function setDashHidden(next) {
  setMode(next === true ? 'off' : 'on')
}

// Off to bed in the header (the cross), or up again (a click on him).
export function setDashNapping(next) {
  setMode(next === true ? 'nap' : 'on')
}

export function useDashHidden() {
  return useSyncExternalStore(subscribe, () => readMode() === 'off', () => false)
}
