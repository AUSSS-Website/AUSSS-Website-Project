import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import useFocusTrap from '../hooks/useFocusTrap.js'
import { MAX_ZOOM, MIN_ZOOM, clampFrame, dragFrame, sourceRect, zoomFrame } from '../lib/photoFrame.js'
import { outlineBtnCls, primaryBtnCls } from './portalUi.jsx'

// Framing a profile photo: the picture in a square with the round photo
// marked on it. Drag the picture (or use the arrow keys) to move it, and the
// slider, the mouse wheel or + and - to zoom. Opens on a newly chosen picture
// and on Reframe, where it starts from the frame the photo was saved with.
//
// `img` is a decoded picture (src/portal/photoCanvas.js loadPicture). Save
// hands back the frame; the caller cuts and uploads the photo.

const STEP = 0.02 // of the square, per arrow press

export default function PhotoFramer({ img, initialFrame, title, saving, error, onSave, onCancel }) {
  const w = img.naturalWidth
  const h = img.naturalHeight
  const [frame, setFrame] = useState(() => clampFrame(initialFrame, w, h))
  const viewRef = useRef(null)
  const [view, setView] = useState(288)
  const drag = useRef(null)
  const trapRef = useFocusTrap(true, () => {
    if (!saving) onCancel()
  })

  // The square is as wide as the dialog allows, up to 320 px.
  useEffect(() => {
    const node = viewRef.current
    if (!node) return
    const measure = () => setView(node.getBoundingClientRect().width || 288)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(node)
    return () => ro.disconnect()
  }, [])

  // The page behind stays put while this is open.
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  // A wheel turned over the picture zooms it rather than scrolling the page.
  // React's onWheel is passive, so this one is added by hand.
  useEffect(() => {
    const node = viewRef.current
    if (!node) return
    const onWheel = (e) => {
      e.preventDefault()
      setFrame((f) => zoomFrame(f, f.zoom * Math.exp(-e.deltaY * 0.002), w, h))
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  }, [w, h])

  const { sx, sy, side } = sourceRect(frame, w, h)
  const scale = view / side

  const onPointerDown = (e) => {
    if (saving) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY }
  }
  const onPointerMove = (e) => {
    if (!drag.current) return
    const dx = e.clientX - drag.current.x
    const dy = e.clientY - drag.current.y
    drag.current = { x: e.clientX, y: e.clientY }
    setFrame((f) => dragFrame(f, dx, dy, view, w, h))
  }
  const onPointerUp = () => {
    drag.current = null
  }

  const onKeyDown = (e) => {
    const move = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]
    if (move) {
      e.preventDefault()
      setFrame((f) => dragFrame(f, move[0] * STEP * view, move[1] * STEP * view, view, w, h))
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault()
      setFrame((f) => zoomFrame(f, f.zoom * 1.1, w, h))
    } else if (e.key === '-') {
      e.preventDefault()
      setFrame((f) => zoomFrame(f, f.zoom / 1.1, w, h))
    }
  }

  return createPortal(
    <div className="enter-scrim fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-forest-950/85 p-4 backdrop-blur-sm reduce-transparency:backdrop-filter-none">
      <div
        ref={trapRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="photo-framer-title"
        tabIndex={-1}
        className="enter-panel w-full max-w-sm rounded-3xl border border-line/15 bg-sunk p-6 shadow-2xl outline-none"
      >
        <h2 id="photo-framer-title" className="heading-serif text-xl text-ink">
          {title}
        </h2>
        <p className="mt-1 text-xs text-soft/65">
          Drag the picture to move it inside the circle, and zoom with the slider.
        </p>

        <div
          ref={viewRef}
          role="img"
          tabIndex={0}
          aria-label="Your photo inside the circle. Arrow keys move the picture; plus and minus zoom."
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
          className="relative mx-auto mt-5 aspect-square w-full max-w-[320px] cursor-grab touch-none select-none overflow-hidden rounded-2xl bg-page outline-none focus-visible:ring-2 focus-visible:ring-medical/60 active:cursor-grabbing"
        >
          <img
            src={img.src}
            alt=""
            draggable={false}
            className="pointer-events-none absolute left-0 top-0 max-w-none origin-top-left"
            style={{
              width: w,
              height: h,
              transform: `translate(${-sx * scale}px, ${-sy * scale}px) scale(${scale})`,
            }}
          />
          {/* The round photo: everything outside the circle is dimmed. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgb(0_0_0/0.5)] ring-2 ring-white/80"
          />
        </div>

        <label className="mt-5 flex items-center gap-3 text-xs font-semibold text-soft/70">
          <span>Zoom</span>
          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={frame.zoom}
            disabled={saving}
            onChange={(e) => setFrame((f) => zoomFrame(f, Number(e.target.value), w, h))}
            className="h-11 flex-1 accent-[rgb(var(--c-cta))]"
          />
        </label>

        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button type="button" disabled={saving} onClick={onCancel} className={outlineBtnCls}>
            Cancel
          </button>
          <button type="button" disabled={saving} onClick={() => onSave(frame)} className={primaryBtnCls}>
            {saving ? 'Saving…' : 'Save photo'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
