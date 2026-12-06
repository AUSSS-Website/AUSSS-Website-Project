// The framing of a profile photo: which square of the original picture the
// round photo shows. Used by src/portal/PhotoFramer.jsx.
//
// A frame is { cx, cy, zoom }: the centre of the square as a fraction of the
// original's width and height, and how far in it is zoomed. At zoom 1 the
// square is as large as the picture's shorter side allows; at zoom 2 it is
// half that. It is kept in fractions so it means the same on the full-size
// original and on any smaller copy of it.

export const MIN_ZOOM = 1
export const MAX_ZOOM = 4
export const CENTRED = Object.freeze({ cx: 0.5, cy: 0.5, zoom: 1 })

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

// The side of the square, in the original's pixels.
function sideOf(zoom, w, h) {
  return Math.min(w, h) / zoom
}

// The same frame moved and zoomed as little as needed for the square to stay
// inside the picture.
export function clampFrame(frame, w, h) {
  const zoom = clamp(Number(frame?.zoom) || 1, MIN_ZOOM, MAX_ZOOM)
  const half = sideOf(zoom, w, h) / 2
  const cx = clamp(Number.isFinite(frame?.cx) ? frame.cx : 0.5, half / w, 1 - half / w)
  const cy = clamp(Number.isFinite(frame?.cy) ? frame.cy : 0.5, half / h, 1 - half / h)
  return { cx, cy, zoom }
}

// The square to cut out of the original: { sx, sy, side } in its pixels.
export function sourceRect(frame, w, h) {
  const { cx, cy, zoom } = clampFrame(frame, w, h)
  const side = sideOf(zoom, w, h)
  return { sx: cx * w - side / 2, sy: cy * h - side / 2, side }
}

// The frame after a drag of (dx, dy) screen pixels across a viewport `view`
// pixels wide: the picture follows the finger, so the square moves the other
// way.
export function dragFrame(frame, dx, dy, view, w, h) {
  const { zoom } = clampFrame(frame, w, h)
  const perPx = sideOf(zoom, w, h) / view
  return clampFrame({ cx: frame.cx - (dx * perPx) / w, cy: frame.cy - (dy * perPx) / h, zoom }, w, h)
}

// The frame at a new zoom, keeping the same centre where it can.
export function zoomFrame(frame, zoom, w, h) {
  return clampFrame({ ...frame, zoom }, w, h)
}

// The framed photo's file name carries its frame, so "Reframe" opens where the
// person left it: '<id>-f<cx>_<cy>_<zoom>.jpg', three decimals each. The id
// is random and the name says nothing else about the original.
export function frameSuffix(frame) {
  const f = (v) => (Math.round(v * 1000) / 1000).toFixed(3)
  return `-f${f(frame.cx)}_${f(frame.cy)}_${f(frame.zoom)}`
}

export function frameFromPath(path) {
  const m = /-f(\d+(?:\.\d+)?)_(\d+(?:\.\d+)?)_(\d+(?:\.\d+)?)\.jpg$/.exec(String(path || ''))
  if (!m) return { ...CENTRED }
  return { cx: Number(m[1]), cy: Number(m[2]), zoom: Number(m[3]) }
}

// A Google account picture's address asks for a size at its end ('=s96-c');
// ask for a larger one, so the photo made from it is sharp.
export function largerGooglePicture(url) {
  const s = String(url || '')
  if (!/^https:\/\/lh\d\.googleusercontent\.com\//.test(s)) return s
  return /=s\d+(-c)?$/.test(s) ? s.replace(/=s\d+(-c)?$/, '=s800-c') : `${s}=s800-c`
}
