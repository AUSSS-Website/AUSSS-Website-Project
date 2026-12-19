import { PIXEL_TREE } from './pixelTree.js'

const { at: AT, atlas: ATLAS, width: W } = PIXEL_TREE

// The background that shows one drawing off the atlas, whatever size the box
// it fills turns out to be.
export function spriteBackground(name) {
  const [x, y, w, h] = AT[name]
  return {
    aspectRatio: `${w} / ${h}`,
    backgroundImage: `url(${PIXEL_TREE.sprites})`,
    backgroundRepeat: 'no-repeat',
    backgroundSize: `${(ATLAS[0] / w) * 100}% ${(ATLAS[1] / h) * 100}%`,
    backgroundPosition: `${(x / (ATLAS[0] - w)) * 100}% ${(y / (ATLAS[1] - h)) * 100}%`,
  }
}

// One drawing on the tree. The sheet's things were drawn large, to be seen on
// their own; on the tree they are `k` of that size, as a share of its width.
export function spriteStyle(name, k = 0.6) {
  return { width: `${(AT[name][2] / W) * k * 100}%`, ...spriteBackground(name) }
}
