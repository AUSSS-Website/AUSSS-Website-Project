import { useEffect } from 'react'
import { prefersReducedMotion } from '../../lib/motion.js'

// Depth for flat drawings: where the pointer is, told to an element as two
// numbers its styles can use.
//
// usePointerVars: `--px` and `--py`, each from -1 to 1, say where the pointer
// is relative to the element's centre (anywhere on the screen, within `reach`
// pixels). They are eased, so a piece turns towards the pointer and does not
// snap. A drawing uses them to turn in perspective, to slide its nearer layers
// further than its far ones, and to move the highlights on its glass.
export function usePointerVars(ref, reach = 520) {
  useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return undefined
    let aimX = 0
    let aimY = 0
    let x = 0
    let y = 0
    let raf = 0
    const frame = () => {
      x += (aimX - x) * 0.12
      y += (aimY - y) * 0.12
      el.style.setProperty('--px', x.toFixed(3))
      el.style.setProperty('--py', y.toFixed(3))
      raf = Math.abs(aimX - x) + Math.abs(aimY - y) > 0.002 ? requestAnimationFrame(frame) : 0
    }
    const onMove = (e) => {
      if (e.pointerType === 'touch') return
      const r = el.getBoundingClientRect()
      // Off screen: nothing to turn.
      if (r.bottom < 0 || r.top > window.innerHeight) return
      aimX = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / reach))
      aimY = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / reach))
      if (!raf) raf = requestAnimationFrame(frame)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [ref, reach])
}

// Cards and other flat things that lean under the pointer: one listener for
// the whole page. Whatever matches `selector` under the pointer gets
// `--hol-rx` and `--hol-ry` (degrees to turn about each axis) and loses them
// when the pointer moves on; holiday.css does the turning.
export function watchTilt(selector, max = 6) {
  if (prefersReducedMotion()) return () => {}
  let cur = null
  let last = null
  let raf = 0
  const clear = (el) => {
    el?.style.removeProperty('--hol-rx')
    el?.style.removeProperty('--hol-ry')
  }
  const apply = () => {
    raf = 0
    if (!cur || !last) return
    const r = cur.getBoundingClientRect()
    const x = (last.clientX - r.left) / r.width - 0.5
    const y = (last.clientY - r.top) / r.height - 0.5
    const m = Number(cur.dataset.tilt) || max
    cur.style.setProperty('--hol-ry', `${(x * 2 * m).toFixed(2)}deg`)
    cur.style.setProperty('--hol-rx', `${(-y * 2 * m).toFixed(2)}deg`)
  }
  const onMove = (e) => {
    if (e.pointerType === 'touch') return
    const el = e.target instanceof Element ? e.target.closest(selector) : null
    if (el !== cur) {
      clear(cur)
      cur = el
    }
    last = e
    if (cur && !raf) raf = requestAnimationFrame(apply)
  }
  const onLeave = () => {
    clear(cur)
    cur = null
  }
  window.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('pointerleave', onLeave)
  return () => {
    window.removeEventListener('pointermove', onMove)
    document.removeEventListener('pointerleave', onLeave)
    cancelAnimationFrame(raf)
    clear(cur)
  }
}
