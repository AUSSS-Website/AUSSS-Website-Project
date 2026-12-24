import { describe, expect, it } from 'vitest'
import { isPhotoFile } from './decodeImage.js'

describe('isPhotoFile', () => {
  it('takes a HEIC that Windows gave no type', () => {
    expect(isPhotoFile({ name: 'IMG_4294.HEIC', type: '' })).toBe(true)
    expect(isPhotoFile({ name: 'photo', type: 'image/heic' })).toBe(true)
  })
  it('takes the ordinary kinds and nothing else', () => {
    expect(isPhotoFile({ name: 'a.jpg', type: 'image/jpeg' })).toBe(true)
    expect(isPhotoFile({ name: 'a.pdf', type: 'application/pdf' })).toBe(false)
    expect(isPhotoFile({ name: 'heic', type: '' })).toBe(false)
  })
})
