import { useSyncExternalStore } from 'react'
import { CHRISTMAS_FEATURE_ENABLED } from '../components/christmas/flag.js'
import { holidayPhase } from './holidaySchedule.js'

// Whether this visitor has pulled the ribbon: the winter holiday theme is off
// until they do, and their choice is kept in this browser (localStorage), like
// the theme. The ribbon (components/christmas/RibbonPull.jsx) and the footer's
// link set it; every seasonal piece reads it.
//
// None of it counts unless holiday mode is on offer: the portal's switch and
// dates (holidaySchedule.js), handed in by hooks/useHolidaySetting.js. The
// visitor's choice is kept meanwhile and holds again when it is next offered.
//
// Pages are pre-rendered in Node, where there is no storage, so it is read the
// first time a browser asks and not when this file loads. The pre-rendered
// page is always the plain one.

const STORAGE_KEY = 'ausss-holiday'

function local() {
  try {
    return window.localStorage
  } catch {
    return null // storage switched off: the choice lasts until the page closes
  }
}

let setting = null
let offered = false

let active = null
function read() {
  if (active === null) {
    active = false
    try {
      active = local()?.getItem(STORAGE_KEY) === 'on'
    } catch {
      /* off, the default */
    }
  }
  return holidayOffered() && active
}

const listeners = new Set()
function subscribe(cb) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export const holidayActive = () => read()
export const holidayOffered = () => CHRISTMAS_FEATURE_ENABLED && offered

// The dates looked at again, with the day as it is now.
export function checkHolidayDates() {
  const next = holidayPhase(setting) === 'on'
  if (next === offered) return
  offered = next
  listeners.forEach((cb) => cb())
}
export function applyHolidaySetting(value) {
  setting = value
  checkHolidayDates()
}

export function setHolidayActive(next) {
  active = next === true
  try {
    if (active) local()?.setItem(STORAGE_KEY, 'on')
    else local()?.removeItem(STORAGE_KEY)
  } catch {
    /* the choice then lasts until the page is closed */
  }
  listeners.forEach((cb) => cb())
}

// For code outside React (Dash's loop): told of every change, returns the undo.
export const onHolidayChange = subscribe

export function useHolidayActive() {
  return useSyncExternalStore(subscribe, read, () => false)
}

// Whether to show the ribbon and the footer's link. Never on the pre-rendered
// page or the first render, like the theme itself.
export function useHolidayOffered() {
  return useSyncExternalStore(subscribe, holidayOffered, () => false)
}
