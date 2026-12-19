import { useEffect, useMemo, useState } from 'react'
import { prefersReducedMotion } from '../../lib/motion.js'
import { cord, FIRST_STEP, SCALE, SHEET, STEP_MS } from './lights.js'
import sheet from '../../assets/christmas/lights.png'

// What the header's lights and the footer's share: the sprites, the cord, and
// the clock their show runs on.

// One thing off the sheet, as a style.
export function sprite({ x, y, w, h }) {
  return {
    width: w * SCALE,
    height: h * SCALE,
    backgroundImage: `url(${sheet})`,
    backgroundSize: `${SHEET.w * SCALE}px ${SHEET.h * SCALE}px`,
    backgroundPosition: `${-x * SCALE}px ${-y * SCALE}px`,
  }
}
// A part of the sheet that has a column a colour.
export const ofColour = (part, colour, y = part.y) => sprite({ ...part, x: colour * SHEET.column + part.x, y })
export const at = (x, y) => ({ left: x * SCALE, top: y * SCALE })

// A box's width in drawn pixels, 0 until it is measured.
export function useDrawnWidth(ref) {
  const [w, setW] = useState(0)
  useEffect(() => {
    const box = ref.current
    const measure = () => setW(Math.ceil(box.clientWidth / SCALE))
    const ro = new ResizeObserver(measure)
    ro.observe(box)
    measure()
    return () => ro.disconnect()
  }, [ref])
  return w
}

// The step the show is at. It stands still, every bulb on, for a reader who
// asked for less motion, and rests while the tab is in the background.
export function useShow() {
  const [step, setStep] = useState(FIRST_STEP)
  useEffect(() => {
    if (prefersReducedMotion()) return undefined
    const t = setInterval(() => {
      if (!document.hidden) setStep((s) => s + 1)
    }, STEP_MS)
    return () => clearInterval(t)
  }, [])
  return step
}

export function Cord({ line, width, height, thick }) {
  const { dark, green } = useMemo(() => cord(line, width, thick), [line, width, thick])
  return (
    <svg
      className="hol-cord"
      width={width * SCALE}
      height={height * SCALE}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      focusable="false"
    >
      <path d={dark} className="hol-cord__dark" />
      <path d={green} className="hol-cord__green" />
    </svg>
  )
}
