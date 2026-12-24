import { describe, expect, it } from 'vitest'
import { isDisplayP3, isHeic } from './heic.js'

const file = (text) => new Blob([Uint8Array.from(text, (c) => c.charCodeAt(0))])

describe('isHeic', () => {
  it('knows an iPhone photo by its first bytes', async () => {
    expect(await isHeic(file('\0\0\0\x24ftypheic\0\0\0\0'))).toBe(true)
    expect(await isHeic(file('\0\0\0\x24ftypmif1\0\0\0\0'))).toBe(true)
  })
  it('refuses other files, a video in the same container included', async () => {
    expect(await isHeic(file('\xff\xd8\xff\xe0\0\x10JFIF\0\x01'))).toBe(false)
    expect(await isHeic(file('\0\0\0\x24ftypqt  \0\0\0\0'))).toBe(false)
    expect(await isHeic(file(''))).toBe(false)
  })
})

describe('isDisplayP3', () => {
  it('finds the profile name in the header', async () => {
    expect(isDisplayP3(await file('desc\0D\0i\0s\0p\0l\0a\0y\0 \0P\x003').arrayBuffer())).toBe(true)
    expect(isDisplayP3(await file('desc\0s\0R\0G\0B').arrayBuffer())).toBe(false)
  })
})
