// Packs the Blender renders of the header's bulbs (render-bulbs.py) into one
// sheet, src/assets/christmas/bulbs.webp: four columns (red, green, blue,
// yellow), the lit row over the unlit one.
//
//   node scripts/holiday/pack-bulbs.mjs <dir with the renders>
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'

const dir = process.argv[2]
if (!dir) throw new Error('Give the folder the bulbs were rendered into.')
const W = 104
const H = 256
const canvas = createCanvas(W * 4, H * 2)
const g = canvas.getContext('2d')
for (const [col, key] of ['r', 'g', 'b', 'y'].entries()) {
  for (const [row, state] of ['on', 'off'].entries()) {
    g.drawImage(await loadImage(`${dir}/${key}-${state}.png`), col * W, row * H, W, H)
  }
}
writeFileSync('src/assets/christmas/bulbs.webp', await canvas.encode('webp', 90))
writeFileSync(`${dir}/sheet.png`, await canvas.encode('png'))
console.log(`bulbs.webp: ${W * 4} by ${H * 2}`)
