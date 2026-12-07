import { describe, expect, it } from 'vitest'

import { placeSpeakers, placeTag, type Box } from './draw'
import { FORMATS, hasTextOnTop, layoutOf } from './formats'
import type { Framing } from './framing'
import {
  createDefaultDesign,
  createSpeaker,
  parseDesign,
  type PhotoAsset,
} from './state'

/** The default design with a second speaker, for tests about neighbors. */
function twoSpeakers() {
  const d = createDefaultDesign()
  const guest = { ...createSpeaker('Guest'), id: 'sp-2' }
  return { ...d, speakers: [...d.speakers, guest] }
}

/** A stand-in photo: the renderer only reads the canvas size and framing. */
function fakePhoto(w: number, h: number, framing: Framing): PhotoAsset {
  const canvas = { width: w, height: h } as HTMLCanvasElement
  return {
    source: canvas,
    cutout: null,
    cutoutFull: null,
    cutoutBox: null,
    framing,
    framingMeasured: true,
    uploadedCutout: false,
    mode: 'original',
    status: 'ready',
    display: {
      color: canvas,
      mono: canvas,
      framed: { color: canvas, mono: canvas },
    },
  }
}

// Two crops of different people: one tight under the chin, one with shoulders.
const tight = fakePhoto(850, 510, {
  top: 0.12,
  eyes: 0.55,
  chin: 0.89,
  cx: 0.42,
  width: 0.32,
})
const loose = fakePhoto(505, 505, {
  top: 0.04,
  eyes: 0.45,
  chin: 0.72,
  cx: 0.52,
  width: 0.54,
})

const face = (rectH: number, p: PhotoAsset) =>
  (p.framing.chin - p.framing.eyes) * rectH

const chinY = (rect: { y: number; h: number }, p: PhotoAsset) =>
  rect.y + p.framing.chin * rect.h

function place(keepClear: Box[] = [], chinMax = 1080) {
  const design = twoSpeakers()
  const [a, b] = design.speakers
  const f = FORMATS.square
  return placeSpeakers(
    f,
    f.layout.speakers,
    design,
    { [a.id]: tight, [b.id]: loose },
    { keepClear, gap: 48, chinMax },
  )
}

describe('snap to fit', () => {
  it('gives every speaker the same face size and lines the chins up', () => {
    const [a, b] = place()
    expect(face(a.rect.h, tight)).toBeCloseTo(face(b.rect.h, loose), 3)
    expect(face(a.rect.h, tight)).toBeCloseTo(
      FORMATS.square.layout.speakers.faceHeight,
      3,
    )
    expect(chinY(a.rect, tight)).toBeCloseTo(chinY(b.rect, loose), 3)
    expect(chinY(a.rect, tight)).toBeLessThanOrEqual(1080)
  })

  it('makes faces smaller to stay clear of taller text', () => {
    const roomy = place([[96, 200, 1100, 400]])
    const crowded = place([[96, 200, 1100, 700]])
    const faceRoomy = face(roomy[0].rect.h, tight)
    const faceCrowded = face(crowded[0].rect.h, tight)
    expect(faceCrowded).toBeLessThan(faceRoomy)
    // The tops of both heads clear the text.
    for (const [p, photo] of [
      [crowded[0], tight],
      [crowded[1], loose],
    ] as const) {
      expect(p.rect.y + photo.framing.top * p.rect.h).toBeGreaterThanOrEqual(
        700,
      )
    }
  })

  it('applies nudges on top of the snapped spot', () => {
    const design = twoSpeakers()
    const [a, b] = design.speakers
    const f = FORMATS.square
    const photos = { [a.id]: tight, [b.id]: loose }
    const opts = { keepClear: [], gap: 48, chinMax: 1080 }
    const before = placeSpeakers(f, f.layout.speakers, design, photos, opts)
    a.adjust.square = { x: 30, y: -20, scale: 1.2 }
    const after = placeSpeakers(f, f.layout.speakers, design, photos, opts)
    expect(after[0].rect.h).toBeCloseTo(before[0].rect.h * 1.2, 3)
    expect(after[0].cx).toBeCloseTo(before[0].cx + 30, 3)
    expect(after[1].rect).toEqual(before[1].rect)
  })

  it('keeps the fixed photo height when snapping is off', () => {
    const design = { ...twoSpeakers(), snap: false }
    const [a] = design.speakers
    const f = FORMATS.square
    const [p] = placeSpeakers(
      f,
      f.layout.speakers,
      design,
      { [a.id]: loose },
      { keepClear: [], gap: 48, chinMax: 1080 },
    )
    expect(p.rect.y + p.rect.h).toBe(f.h)
    expect(p.extendTo).toBeUndefined()
  })
})

describe('name tags', () => {
  const f = FORMATS.square
  const L = f.layout.speakers
  const opts = { keepClear: [], gap: 48, chinMax: 1080 }

  it('move with the speaker when the photo is nudged', () => {
    const design = twoSpeakers()
    const [a, b] = design.speakers
    const photos = { [a.id]: tight, [b.id]: loose }
    const [before] = placeSpeakers(f, L, design, photos, opts)
    expect(before.followY).toBeCloseTo(0, 6)
    a.adjust.square = { x: 40, y: -60, scale: 1 }
    const [after] = placeSpeakers(f, L, design, photos, opts)
    expect(after.followY).toBeCloseTo(-60, 6)
    const t0 = placeTag(f, before, { x: 0, y: 0 }, 200, 60, L.tagBottom, 20)
    const t1 = placeTag(f, after, { x: 0, y: 0 }, 200, 60, L.tagBottom, 20)
    expect(t1.x - t0.x).toBeCloseTo(40, 6)
    expect(t1.y - t0.y).toBeCloseTo(-60, 6)
  })

  it('apply their own offset and stay on the canvas', () => {
    const design = twoSpeakers()
    const [a] = design.speakers
    const [p] = placeSpeakers(f, L, design, { [a.id]: tight }, opts)
    const base = placeTag(f, p, { x: 0, y: 0 }, 200, 60, L.tagBottom, 20)
    const moved = placeTag(f, p, { x: 15, y: 25 }, 200, 60, L.tagBottom, 20)
    expect(moved.x - base.x).toBeCloseTo(15, 6)
    expect(moved.y - base.y).toBeCloseTo(25, 6)
    const far = placeTag(f, p, { x: 0, y: 5000 }, 200, 60, L.tagBottom, 20)
    expect(far.y).toBe(f.h - 20 - 60)
  })

  it('keep saved offsets and drop invalid ones', () => {
    const d = parseDesign({
      snap: true,
      speakers: [{ name: 'A', tag: { wide: { x: 12, y: 'no' } } }],
    })
    expect(d?.speakers[0].tag.wide).toEqual({ x: 12, y: 0 })
    expect(d?.speakers[0].tag.square).toEqual({ x: 0, y: 0 })
  })
})

describe('designs saved while there were two brands', () => {
  it('keep the 2026 nudges and offsets and drop the classic ones', () => {
    const d = parseDesign({
      version: 'classic',
      theme: 'pink',
      logo: 'tile',
      classicLayout: 'stacked',
      grain: 0.3,
      snap: true,
      speakers: [
        {
          name: 'A',
          adjust: { wide: { x: 99, y: 99, scale: 2 } },
          adjust2026: { wide: { x: 5, y: -4, scale: 1.1 } },
          tag: { wide: { x: 50, y: 50 } },
          tag2026: { wide: { x: 7, y: 8 } },
        },
      ],
    })!
    expect(d.speakers[0].adjust.wide).toEqual({ x: 5, y: -4, scale: 1.1 })
    expect(d.speakers[0].tag.wide).toEqual({ x: 7, y: 8 })
    expect(d.speakers[0]).not.toHaveProperty('adjust2026')
    expect(d.speakers[0]).not.toHaveProperty('tag2026')
    for (const key of ['version', 'theme', 'logo', 'classicLayout', 'grain'])
      expect(d).not.toHaveProperty(key)
    expect(d.wideLayout).toBe('side')
  })
})

describe('Text on top', () => {
  it('is offered for the landscape sizes only', () => {
    expect(hasTextOnTop('wide')).toBe(true)
    expect(hasTextOnTop('stream')).toBe(true)
    expect(hasTextOnTop('og')).toBe(true)
    expect(hasTextOnTop('square')).toBe(false)
    expect(layoutOf(FORMATS.square, true)).toBe(FORMATS.square.layout)
  })

  it('anchors the text to the top and spreads the speakers below it', () => {
    for (const key of ['wide', 'stream', 'og'] as const) {
      const f = FORMATS[key]
      const side = layoutOf(f, false)
      const top = layoutOf(f, true)
      expect(side.text.anchor).toBe('bottom')
      expect(top.text.anchor).toBe('top')
      expect(top.pad).toBe(side.pad)
      expect(top.text.width).toBeGreaterThan(side.text.width)
      expect(top.speakers.right - top.speakers.left).toBeGreaterThan(
        side.speakers.right - side.speakers.left,
      )
    }
  })

  it('keeps snapped faces below the text across the top', () => {
    const design = { ...twoSpeakers(), wideLayout: 'top' as const }
    const [a, b] = design.speakers
    const f = FORMATS.wide
    const L = layoutOf(f, true)
    const textBox: Box = [L.pad, 150, L.pad + L.text.width, 400]
    const placed = placeSpeakers(
      f,
      L.speakers,
      design,
      { [a.id]: tight, [b.id]: loose },
      { keepClear: [textBox], gap: L.pad * 0.5, chinMax: 830 },
    )
    for (const [p, photo] of [
      [placed[0], tight],
      [placed[1], loose],
    ] as const) {
      expect(p.rect.y + photo.framing.top * p.rect.h).toBeGreaterThanOrEqual(
        400,
      )
    }
    expect(face(placed[0].rect.h, tight)).toBeCloseTo(
      face(placed[1].rect.h, loose),
      3,
    )
  })
})

describe('face size by speaker count', () => {
  const f = FORMATS.square
  const L = f.layout.speakers
  const opts = { keepClear: [], gap: 48, chinMax: 1080 }
  const withSpeakers = (n: number) => {
    const design = twoSpeakers()
    const speakers = Array.from({ length: n }, (_, i) => ({
      ...design.speakers[0],
      id: `sp-${i}`,
    }))
    const photos = Object.fromEntries(speakers.map((s) => [s.id, tight]))
    return placeSpeakers(f, L, { ...design, speakers }, photos, opts)
  }

  it('gives one speaker a larger face and four a smaller one', () => {
    const one = face(withSpeakers(1)[0].rect.h, tight)
    const two = face(withSpeakers(2)[0].rect.h, tight)
    const four = face(withSpeakers(4)[0].rect.h, tight)
    expect(one).toBeCloseTo(L.faceHeight * 1.25, 3)
    expect(two).toBeCloseTo(L.faceHeight, 3)
    expect(four).toBeLessThan(two)
    expect(four).toBeGreaterThan(L.faceHeight * 0.7)
  })
})

describe('headshot styles', () => {
  const f = FORMATS.wide
  const L = layoutOf(f, true)
  const four = () => {
    const design = twoSpeakers()
    const speakers = Array.from({ length: 4 }, (_, i) => ({
      ...design.speakers[0],
      id: `sp-${i}`,
    }))
    return { ...design, speakers, wideLayout: 'top' as const }
  }
  const photosFor = (ids: string[]) =>
    Object.fromEntries(ids.map((id, i) => [id, i % 2 ? loose : tight]))
  const text: Box = [300, 76, 1500, 360]
  const opts = {
    keepClear: [text],
    gap: L.pad * 0.5,
    chinMax: 830,
    tagH: 54,
    ring: '#2dd4bf',
  }

  it('puts circles below the text, staggered, with tags on their edge', () => {
    const design = { ...four(), headshots: 'circles' as const }
    const placed = placeSpeakers(
      f,
      L.speakers,
      design,
      photosFor(design.speakers.map((s) => s.id)),
      opts,
    )
    for (const p of placed) {
      expect(p.frame?.shape).toBe('circle')
      const fr = p.frame!
      expect(fr.cy - fr.d / 2).toBeGreaterThanOrEqual(text[3])
      expect(fr.cy + fr.d / 2).toBeLessThanOrEqual(f.h)
      expect(p.tagCenterY).toBeCloseTo(fr.cy + fr.d / 2, 3)
    }
    // Every circle is the same size, and neighbors alternate up and down.
    expect(new Set(placed.map((p) => p.frame!.d)).size).toBe(1)
    expect(placed[1].frame!.cy).toBeLessThan(placed[0].frame!.cy)
    // No two circles overlap.
    for (let i = 1; i < placed.length; i++) {
      const a = placed[i - 1].frame!
      const b = placed[i].frame!
      expect(b.cx - a.cx).toBeGreaterThanOrEqual(a.d)
    }
  })

  it('colors tiles from the gradient', () => {
    const design = { ...four(), headshots: 'tiles' as const }
    const placed = placeSpeakers(
      f,
      L.speakers,
      design,
      {},
      {
        ...opts,
        tileColors: ['#2dd4bf', '#facc15'],
      },
    )
    expect(placed.map((p) => p.frame!.color)).toEqual([
      '#2dd4bf',
      '#facc15',
      '#2dd4bf',
      '#facc15',
    ])
  })

  it('draws the middle of a group in front', () => {
    const design = { ...four(), headshots: 'group' as const }
    const placed = placeSpeakers(
      f,
      L.speakers,
      design,
      photosFor(design.speakers.map((s) => s.id)),
      opts,
    )
    expect(placed[1].z).toBeGreaterThan(placed[0].z)
    expect(placed[2].z).toBeGreaterThan(placed[3].z)
    // The middle two are a little larger.
    expect(face(placed[1].rect.h, loose)).toBeGreaterThan(
      face(placed[3].rect.h, loose),
    )
  })

  it('makes the first speaker the Spotlight and the others circles', () => {
    const design = { ...four(), headshots: 'spotlight' as const }
    const placed = placeSpeakers(
      f,
      L.speakers,
      design,
      photosFor(design.speakers.map((s) => s.id)),
      opts,
    )
    expect(placed[0].frame).toBeUndefined()
    expect(placed.slice(1).every((p) => p.frame?.shape === 'circle')).toBe(true)
    // The guests sit to the side of the main speaker.
    const heroLeft = placed[0].cx - (tight.framing.width * placed[0].rect.w) / 2
    for (const p of placed.slice(1)) {
      expect(p.frame!.cx + p.frame!.d / 2).toBeLessThanOrEqual(heroLeft)
    }
  })

  it('exports a question mark only for mystery guests', () => {
    const design = { ...four(), headshots: 'circles' as const }
    design.speakers[2] = { ...design.speakers[2], mystery: true }
    const placed = placeSpeakers(f, L.speakers, design, {}, opts)
    expect(placed.map((p) => p.mystery)).toEqual([false, false, true, false])
  })
})

describe('photos in frames', () => {
  const f = FORMATS.square
  const L = f.layout.speakers
  const opts = { keepClear: [], gap: 48, chinMax: 1080 }
  // A photo that keeps its background: faded edges outside frames only.
  const plain = { width: 600, height: 600 } as HTMLCanvasElement
  const faded = { width: 600, height: 600 } as HTMLCanvasElement
  const photo: PhotoAsset = {
    ...fakePhoto(600, 600, loose.framing),
    source: plain,
    display: {
      color: faded,
      mono: faded,
      framed: { color: plain, mono: plain },
    },
  }

  it('draw the photo without faded edges in circles and tiles', () => {
    for (const headshots of ['circles', 'tiles'] as const) {
      const design = { ...twoSpeakers(), headshots }
      const photos = Object.fromEntries(
        design.speakers.map((s) => [s.id, photo]),
      )
      for (const p of placeSpeakers(f, L, design, photos, opts)) {
        expect(p.image).toBe(plain)
      }
    }
  })

  it('keep the faded edges in a lineup', () => {
    const design = { ...twoSpeakers(), headshots: 'lineup' as const }
    const photos = Object.fromEntries(design.speakers.map((s) => [s.id, photo]))
    for (const p of placeSpeakers(f, L, design, photos, opts)) {
      expect(p.image).toBe(faded)
    }
  })
})
