import { describe, expect, it } from 'vitest'
import {
  CENTRED,
  clampFrame,
  dragFrame,
  frameFromPath,
  frameSuffix,
  largerGooglePicture,
  sourceRect,
  zoomFrame,
} from './photoFrame.js'

describe('sourceRect', () => {
  it('cuts the largest centred square at zoom 1', () => {
    expect(sourceRect(CENTRED, 1000, 600)).toEqual({ sx: 200, sy: 0, side: 600 })
    expect(sourceRect(CENTRED, 600, 1000)).toEqual({ sx: 0, sy: 200, side: 600 })
  })

  it('cuts a smaller square when zoomed in', () => {
    expect(sourceRect({ cx: 0.5, cy: 0.5, zoom: 2 }, 1000, 600)).toEqual({ sx: 350, sy: 150, side: 300 })
  })

  it('never reaches outside the picture', () => {
    const r = sourceRect({ cx: 0, cy: 1, zoom: 2 }, 1000, 600)
    expect(r.sx).toBe(0)
    expect(r.sy + r.side).toBeCloseTo(600)
  })
})

describe('clampFrame', () => {
  it('keeps the zoom between 1 and 4', () => {
    expect(clampFrame({ cx: 0.5, cy: 0.5, zoom: 0.2 }, 100, 100).zoom).toBe(1)
    expect(clampFrame({ cx: 0.5, cy: 0.5, zoom: 9 }, 100, 100).zoom).toBe(4)
  })

  it('pins a square picture at zoom 1 to its centre', () => {
    expect(clampFrame({ cx: 0.1, cy: 0.9, zoom: 1 }, 512, 512)).toEqual(CENTRED)
  })

  it('mends a broken frame', () => {
    expect(clampFrame({}, 200, 100)).toEqual({ cx: 0.5, cy: 0.5, zoom: 1 })
  })
})

describe('dragFrame', () => {
  it('moves the picture with the finger', () => {
    // A wide picture at zoom 1 can only move sideways. Dragging right shows
    // more of its left: the square's centre moves left.
    const f = dragFrame(CENTRED, 50, 50, 300, 1000, 600)
    expect(f.cx).toBeLessThan(0.5)
    expect(f.cy).toBe(0.5)
    // 50 screen px over a 300 px view of a 600 px square = 100 picture px.
    expect(f.cx).toBeCloseTo(0.4)
  })
})

describe('zoomFrame', () => {
  it('pulls the centre back in when zooming out would show past the edge', () => {
    const f = zoomFrame({ cx: 0.9, cy: 0.5, zoom: 4 }, 1, 1000, 600)
    expect(f).toEqual({ cx: 0.7, cy: 0.5, zoom: 1 })
  })
})

describe('frame in the file name', () => {
  it('round-trips', () => {
    const frame = { cx: 0.4321, cy: 0.61, zoom: 1.5 }
    const path = `abc/123${frameSuffix(frame)}.jpg`
    expect(path).toBe('abc/123-f0.432_0.610_1.500.jpg')
    expect(frameFromPath(path)).toEqual({ cx: 0.432, cy: 0.61, zoom: 1.5 })
  })

  it('reads a name with no frame as centred', () => {
    expect(frameFromPath('abc/123.jpg')).toEqual(CENTRED)
    expect(frameFromPath(null)).toEqual(CENTRED)
  })
})

describe('largerGooglePicture', () => {
  it('asks Google for a larger picture', () => {
    expect(largerGooglePicture('https://lh3.googleusercontent.com/a/xyz=s96-c')).toBe(
      'https://lh3.googleusercontent.com/a/xyz=s800-c',
    )
    expect(largerGooglePicture('https://lh3.googleusercontent.com/a/xyz')).toBe(
      'https://lh3.googleusercontent.com/a/xyz=s800-c',
    )
  })

  it('leaves any other address alone', () => {
    expect(largerGooglePicture('https://example.test/a.jpg')).toBe('https://example.test/a.jpg')
  })
})
