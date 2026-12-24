// HEIC, the format iPhones save photos in. Safari opens it; Chrome, Brave,
// Edge and Firefox mostly do not, so for them the photo is decoded here, in a
// worker that is downloaded (about 3 MB) only when such a photo is picked.

const HEIC_BRANDS = ['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'mif1', 'msf1']

const ascii = (bytes) => String.fromCharCode(...bytes)

// Goes by the file's first bytes: Windows often gives a HEIC file no type, and
// a renamed JPEG is not one whatever its name says.
export async function isHeic(file) {
  const head = ascii(new Uint8Array(await file.slice(4, 12).arrayBuffer()))
  return head.slice(0, 4) === 'ftyp' && HEIC_BRANDS.includes(head.slice(4))
}

// True when the photo's colour profile is Display P3, as an iPhone's is. The
// profile's name is in the file's header, as UTF-16. Reading such a photo as
// plain sRGB would leave its colours dull.
export function isDisplayP3(buffer) {
  const head = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 65536))
  return new TextDecoder('latin1').decode(head).includes([...'Display P3'].join('\0'))
}

let worker = null
let nextId = 0
const waiting = new Map()

// The worker holds the memory of the largest photo it has seen, so it is let
// go as soon as nothing is waiting for it.
function stopWorker() {
  worker?.terminate()
  worker = null
}

function startWorker() {
  worker = new Worker(new URL('./heicWorker.js', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data: { id, photo, error } }) => {
    const job = waiting.get(id)
    waiting.delete(id)
    if (waiting.size === 0) stopWorker()
    if (error) job.reject(new Error(error))
    else job.resolve(photo)
  }
  // The worker itself failed (it could not be downloaded, say): no answer will
  // come for anything that waits.
  worker.onerror = () => {
    const jobs = [...waiting.values()]
    waiting.clear()
    stopWorker()
    for (const job of jobs) job.reject(new Error('The HEIC decoder could not be loaded'))
  }
}

// A HEIC file -> an upright ImageBitmap.
export async function decodeHeic(file) {
  const buffer = await file.arrayBuffer()
  const colorSpace = isDisplayP3(buffer) ? 'display-p3' : 'srgb'
  const { width, height, data } = await new Promise((resolve, reject) => {
    const id = nextId++
    waiting.set(id, { resolve, reject })
    if (!worker) startWorker()
    worker.postMessage({ id, buffer }, [buffer])
  })
  return createImageBitmap(new ImageData(data, width, height, { colorSpace }))
}
