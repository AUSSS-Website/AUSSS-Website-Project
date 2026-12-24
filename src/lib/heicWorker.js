import libheifModule from 'libheif-js/libheif/libheif.js'

// Decodes one HEIC photo per message, off the page's own thread (lib/heic.js).
// This is libheif's plain JavaScript build: the WebAssembly one is faster but
// the site's Content-Security-Policy (vercel.json) refuses it.

let library = null

async function decode(buffer) {
  library ??= await libheifModule()
  const decoder = new library.HeifDecoder()
  let images = []
  try {
    images = decoder.decode(new Uint8Array(buffer))
    const image = images.find((x) => x.is_primary()) || images[0]
    if (!image) throw new Error('No photo in the file')
    const width = image.get_width()
    const height = image.get_height()
    // libheif applies the photo's rotation itself, and fills in the colours;
    // the see-through value of each pixel it leaves to us.
    const data = new Uint8ClampedArray(width * height * 4).fill(255)
    await new Promise((resolve, reject) => {
      image.display({ data, width, height }, (shown) =>
        shown ? resolve() : reject(new Error('The photo could not be decoded')),
      )
    })
    return { width, height, data }
  } finally {
    for (const image of images) image.free()
    if (decoder.decoder) library.heif_context_free(decoder.decoder)
  }
}

self.onmessage = async ({ data: { id, buffer } }) => {
  try {
    const photo = await decode(buffer)
    self.postMessage({ id, photo }, [photo.data.buffer])
  } catch (err) {
    self.postMessage({ id, error: String(err?.message || err) })
  }
}
