import { describe, expect, it } from 'vitest'

import { toneData } from './photo'
import { createDefaultDesign, defaultTone, parseDesign } from './state'

const px = (...rgba: number[]) => new Uint8ClampedArray(rgba)

describe('photo adjustments', () => {
  it('leave the photo alone at zero', () => {
    const d = px(10, 120, 240, 200)
    toneData(d, defaultTone())
    expect([...d]).toEqual([10, 120, 240, 200])
  })

  it('brighten, add contrast and desaturate without touching alpha', () => {
    const bright = px(100, 100, 100, 50)
    toneData(bright, { brightness: 50, contrast: 0, saturation: 0 })
    expect([...bright]).toEqual([140, 140, 140, 50])

    const contrast = px(64, 128, 192, 255)
    toneData(contrast, { brightness: 0, contrast: 100, saturation: 0 })
    expect([...contrast]).toEqual([0, 128, 255, 255])

    const gray = px(200, 100, 50, 255)
    toneData(gray, { brightness: 0, contrast: 0, saturation: -100 })
    expect(gray[0]).toBe(gray[1])
    expect(gray[1]).toBe(gray[2])
  })

  it('are saved with each speaker and clamped when loaded', () => {
    expect(createDefaultDesign().speakers[0].tone).toEqual(defaultTone())
    const d = parseDesign({
      speakers: [{ name: 'A', tone: { brightness: 30, contrast: 500 } }],
    })
    expect(d?.speakers[0].tone).toEqual({
      brightness: 30,
      contrast: 100,
      saturation: 0,
    })
  })

  it('start the host as Tania with no role', () => {
    const [host] = createDefaultDesign().speakers
    expect(host.name).toBe('Tania')
    expect(host.role).toBe('')
  })
})
