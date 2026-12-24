import { decodeHeic, isHeic } from './heic.js'

// Opening a photo someone has picked. Every photo picker on the site and in
// the portal comes through here, so they all take the same files.

// For a file input that takes photos. The endings are there for the browsers
// that do not count HEIC as an image.
export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,.heic,.heif'

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']

export function isPhotoFile(file) {
  if (PHOTO_TYPES.includes(file.type)) return true
  // Some browsers leave `type` blank for HEIC; go by the name.
  return /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name || '')
}

// Marked so that errorText (errorText.js) shows the sentence as written.
const refusal = (message) => Object.assign(new Error(message), { rejected: true })

// The picked file decoded with its EXIF orientation applied (phones store
// portrait shots sideways plus a rotation flag). createImageBitmap does that
// natively; the <img> route is the fallback for browsers without it. Most
// browsers cannot open an iPhone's HEIC either way: heic.js does it then.
export async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      /* fall through */
    }
  }
  if (await isHeic(file)) {
    try {
      return await decodeHeic(file)
    } catch {
      throw refusal('This HEIC photo could not be read. Try again, or save it as a JPEG first.')
    }
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(refusal('That file could not be read as an image'))
    }
    img.src = url
  })
}
