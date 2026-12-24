import { isHeic } from '../lib/heic.js'
import { sourceRect } from '../lib/photoFrame.js'
import { resizeImage } from '../lib/resizeImage.js'

// Drawing a profile photo in the browser before it is sent: the framed square
// every page shows, and the whole original kept for reframing later. Both are
// JPEGs under the avatars bucket's 1 MB limit.

const PHOTO_SIZE = 512
const ORIGINAL_MAX = 1600
const HEIC_MAX = 3000
const LIMIT = 1_000_000

// A picture from a chosen file, a downloaded original (both Blobs) or an
// address on another site that allows it (a Google account picture; without
// crossOrigin the canvas would refuse to give its pixels back).
// Resolves to { img, done }, where done() lets go of a Blob's address.
export async function loadPicture(source) {
  const img = new Image()
  let url = ''
  if (typeof source === 'string') {
    img.crossOrigin = 'anonymous'
    img.src = source
  } else {
    url = URL.createObjectURL(source)
    img.src = url
  }
  try {
    await img.decode()
  } catch (err) {
    if (url) URL.revokeObjectURL(url)
    // An iPhone's HEIC, which this browser cannot show: framed from a JPEG of
    // it, large enough to zoom into.
    if (typeof source !== 'string' && (await isHeic(source))) {
      return loadPicture(await resizeImage(source, HEIC_MAX, 0.92))
    }
    throw err
  }
  return { img, done: () => url && URL.revokeObjectURL(url) }
}

function toJpeg(canvas, quality) {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode image'))), 'image/jpeg', quality),
  )
}

function canvasOf(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas
}

// The square the frame shows, 512 px.
export async function framedPhoto(img, frame) {
  const w = img.naturalWidth
  const h = img.naturalHeight
  const { sx, sy, side } = sourceRect(frame, w, h)
  const out = Math.min(PHOTO_SIZE, Math.round(side)) || PHOTO_SIZE
  const canvas = canvasOf(out, out)
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, sx, sy, side, side, 0, 0, out, out)
  return toJpeg(canvas, 0.88)
}

// The whole picture, no longer than 1600 px on a side, made smaller and
// coarser in steps until it is under 1 MB.
export async function originalPhoto(img) {
  let max = ORIGINAL_MAX
  let quality = 0.85
  for (let i = 0; i < 6; i += 1) {
    const w = img.naturalWidth
    const h = img.naturalHeight
    const k = Math.min(1, max / Math.max(w, h))
    const canvas = canvasOf(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)))
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await toJpeg(canvas, quality)
    if (blob.size <= LIMIT) return blob
    max = Math.round(max * 0.8)
    quality = Math.max(0.6, quality - 0.05)
  }
  throw new Error('That image is too large to keep. Choose a smaller one.')
}
