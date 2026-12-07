import { describe, expect, it } from 'vitest'

import {
  MAX_QUALITY,
  MIN_QUALITY,
  fitToLimit,
  formatBytes,
  type Encoder,
} from './file-size'

/**
 * A stand-in encoder: a PNG of `png` bytes, and JPEGs whose size grows with
 * quality and with the square of the scale, like real ones roughly do.
 */
function fakeEncoder(png: number, jpegAtFull: (q: number) => number) {
  const calls: { type: string; quality: number; scale: number }[] = []
  const encode: Encoder = async (type, quality, scale) => {
    calls.push({ type, quality, scale })
    const size =
      type === 'image/png'
        ? png * scale * scale
        : jpegAtFull(quality) * scale * scale
    return new Blob([new Uint8Array(Math.round(size))], { type })
  }
  return { encode, calls }
}

const linear = (q: number) => 500_000 + q * 4_000_000 // 0.5 MB to 4.5 MB

describe('fitToLimit', () => {
  it('keeps the PNG with no limit', async () => {
    const { encode, calls } = fakeEncoder(9_000_000, linear)
    const image = await fitToLimit(encode, null)
    expect(image.type).toBe('image/png')
    expect(image.over).toBe(false)
    expect(calls).toHaveLength(1)
  })

  it('keeps the PNG when it already fits', async () => {
    const { encode } = fakeEncoder(1_500_000, linear)
    const image = await fitToLimit(encode, 2_000_000)
    expect(image.type).toBe('image/png')
    expect(image.ext).toBe('png')
  })

  it('uses the best JPEG quality at full size when it fits outright', async () => {
    const { encode } = fakeEncoder(7_000_000, linear)
    const image = await fitToLimit(encode, 5_000_000)
    expect(image.type).toBe('image/jpeg')
    expect(image.quality).toBe(MAX_QUALITY)
    expect(image.scale).toBe(1)
  })

  it('searches between the quality bounds', async () => {
    const curve = (q: number) => q * 3_000_000 // fits at 2 MB below q 0.667
    const { encode } = fakeEncoder(7_000_000, curve)
    const image = await fitToLimit(encode, 2_000_000)
    expect(image.scale).toBe(1)
    expect(image.quality).toBeGreaterThanOrEqual(MIN_QUALITY)
    expect(image.quality).toBeLessThanOrEqual(2 / 3)
    expect(image.quality).toBeGreaterThan(0.65)
    expect(image.blob.size).toBeLessThanOrEqual(2_000_000)
    expect(image.over).toBe(false)
  })

  it('makes the image smaller only when no quality fits at full size', async () => {
    const heavy = (q: number) => 3_000_000 + q * 1_000_000
    const { encode } = fakeEncoder(12_000_000, heavy)
    const image = await fitToLimit(encode, 2_000_000)
    expect(image.scale).toBeLessThan(1)
    expect(image.blob.size).toBeLessThanOrEqual(2_000_000)
    expect(image.over).toBe(false)
  })

  it('flags the smallest attempt when nothing fits', async () => {
    const { encode } = fakeEncoder(200_000_000, () => 100_000_000)
    const image = await fitToLimit(encode, 2_000_000)
    expect(image.over).toBe(true)
    expect(image.type).toBe('image/jpeg')
    expect(image.quality).toBe(MIN_QUALITY)
  })
})

describe('formatBytes', () => {
  it('never rounds a file up to the limit', () => {
    expect(formatBytes(1_999_999)).toBe('1.9 MB')
    expect(formatBytes(4_999_999)).toBe('4.9 MB')
    expect(formatBytes(860_400)).toBe('860 KB')
  })
})
