// Brings the logos in public/ down to a size the site can use. Run after
// putting a new logo there:
//   node scripts/shrink-logos.mjs
//
// The drawings come 4,500 to 13,000 px wide. They are small files, but a
// browser unpacks every pixel to show one, and the home page stood still for a
// moment at each while it was scrolled. Nothing on the site shows a committee's
// logo over 200 px or a wordmark over 500, so these sizes stay sharp on every
// screen. A logo already small enough is left alone. Keep the original: this
// writes over the file.
//
// sharp is not one of the site's packages. It is taken from _source/ (not in the
// repository); without it, run `npm install --no-save sharp` first.
import fs from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'

const sharp = createRequire(path.resolve('_source/package.json'))('sharp')

const FOLDERS = [
  ['public/assets/logos', 800],
  ['public/assets/ifmsa', 1600],
]

for (const [folder, side] of FOLDERS) {
  for (const name of await fs.readdir(folder)) {
    if (!name.endsWith('.png')) continue
    const file = path.join(folder, name)
    const before = await fs.readFile(file)
    const { width, height } = await sharp(before).metadata()
    if (Math.max(width, height) <= side) continue
    const { data, info } = await sharp(before)
      .resize({ width: side, height: side, fit: 'inside' })
      .png({ compressionLevel: 9 })
      .toBuffer({ resolveWithObject: true })
    await fs.writeFile(file, data)
    console.log(`${name}: ${width}x${height} -> ${info.width}x${info.height}, ${before.length >> 10} -> ${data.length >> 10} KB`)
  }
}
