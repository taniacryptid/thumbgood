import { afterEach, describe, expect, it } from 'vitest'
import { STARTER_KIT } from '@/brand.config'
import { recolorDesign } from './apply'
import { parseBrandKit, type BrandKit } from './kit'
import { PALETTE, TEXT_DARK, applyBrand } from '@/lib/template/brand'
import { FONT_DISPLAY, DISPLAY_WEIGHT } from '@/lib/template/draw'
import {
  GRADIENT_PRESETS,
  isOnBrand,
  presetSpec,
} from '@/lib/template/gradient'
import { LOGO_HEX } from '@/lib/template/logo'
import { createDefaultDesign } from '@/lib/template/state'

const forest: BrandKit = {
  ...STARTER_KIT,
  id: 'kit-1',
  name: 'Forest',
  palette: {
    ...STARTER_KIT.palette,
    black: '#0b1a12',
    ink: '#123322',
    red: '#f2c14e',
  },
  fonts: { ...STARTER_KIT.fonts, display: 'anton' },
}

afterEach(() => applyBrand(STARTER_KIT))

describe('parseBrandKit', () => {
  it('fills in and clamps every field from the base kit', () => {
    const kit = parseBrandKit(
      {
        name: '  ',
        palette: { black: '#ABCDEF', red: 'not a color' },
        fonts: { display: 'no-such-font', label: 'oswald' },
        people: [{ id: 'p', photo: 'https://elsewhere.example/x.png' }],
      },
      STARTER_KIT,
    )
    expect(kit.name).toBe('Untitled brand')
    expect(kit.palette.black).toBe('#abcdef')
    expect(kit.palette.red).toBe(STARTER_KIT.palette.red)
    expect(kit.fonts.display).toBe(STARTER_KIT.fonts.display)
    expect(kit.fonts.label).toBe('oswald')
    // Photos may only come from the site or the user's own uploads.
    expect(kit.people).toEqual([])
    expect(kit.logo).toEqual(STARTER_KIT.logo)
  })

  it('drops a host who isn’t one of the people', () => {
    expect(parseBrandKit({ hostId: 'ghost' }, STARTER_KIT).hostId).toBeNull()
  })
})

describe('applyBrand', () => {
  it('switches the palette, fonts, logo colors and presets at once', () => {
    applyBrand(forest)
    expect(PALETTE.black).toBe('#0b1a12')
    expect(TEXT_DARK).toBe('#0b1a12')
    expect(LOGO_HEX.red).toBe('#f2c14e')
    expect(FONT_DISPLAY).toContain('"Anton"')
    expect(DISPLAY_WEIGHT).toBe(400)
    expect(GRADIENT_PRESETS[0].colors).toEqual([
      '#0b1a12',
      '#f2c14e',
      '#123322',
    ])
    expect(isOnBrand(presetSpec(0).colors)).toBe(true)
    expect(createDefaultDesign().title).toBe(forest.text.eventTitle)
  })
})

describe('recolorDesign', () => {
  it('moves palette colors to the same slots of the new kit', () => {
    const d = createDefaultDesign()
    d.gradientSpec.colors = [
      STARTER_KIT.palette.black,
      '#123456',
      STARTER_KIT.palette.red,
    ]
    expect(recolorDesign(d, STARTER_KIT, forest).gradientSpec.colors).toEqual([
      '#0b1a12',
      '#123456',
      '#f2c14e',
    ])
  })
})

describe('fromStarter', () => {
  it('drops the example person from kits made from the starter', async () => {
    const { fromStarter } = await import('@/brand.config')
    const kit = fromStarter(STARTER_KIT)
    expect(STARTER_KIT.people.length).toBe(1)
    expect(kit.people).toEqual([])
    expect(kit.hostId).toBeNull()
    expect(kit.palette).toEqual(STARTER_KIT.palette)
  })
})

describe('example kits', () => {
  it('are valid kits with library fonts and a readable accent', async () => {
    const { EXAMPLE_KITS } = await import('@/brand.config')
    const { fontById } = await import('./fonts')
    const { contrast } = await import('@/lib/template/brand')
    expect(new Set(EXAMPLE_KITS.map((k) => k.id)).size).toBe(3)
    for (const kit of EXAMPLE_KITS) {
      expect(parseBrandKit(kit, STARTER_KIT)).toEqual(kit)
      for (const id of Object.values(kit.fonts))
        expect(fontById(id)).toBeTruthy()
      expect(contrast(kit.palette.white, kit.palette.black)).toBeGreaterThan(7)
      expect(contrast(kit.palette.red, kit.palette.black)).toBeGreaterThan(3)
    }
  })
})

describe('light kits', () => {
  it('get light presets, and switching keeps the same preset', async () => {
    const { PAPER_KIT } = await import('@/brand.config')
    const { presetsFor } = await import('@/lib/template/gradient')
    const { luminance, contrast } = await import('@/lib/template/brand')
    const light = presetsFor(PAPER_KIT)
    expect(light.length).toBe(presetsFor(STARTER_KIT).length)
    // A cream base, with darker petal colors only in small blobs.
    expect(luminance(light[0].colors[0])).toBeGreaterThan(0.5)
    for (const p of light.filter((p) => p.mode !== 'mesh'))
      expect(luminance(p.colors[0])).toBeGreaterThan(0.2)
    expect(contrast(PAPER_KIT.palette.red, light[0].colors[0])).toBeGreaterThan(
      3,
    )
    const d = { ...createDefaultDesign(), gradientSpec: presetSpec(0) }
    expect(
      recolorDesign(d, STARTER_KIT, PAPER_KIT).gradientSpec.colors,
    ).toEqual(light[0].colors)
  })
})

describe('neon kits', () => {
  it('get their own presets, readable with light text', async () => {
    const { ARCADE_KIT } = await import('@/brand.config')
    const { presetsFor, sameGradient } = await import('@/lib/template/gradient')
    const neon = presetsFor(ARCADE_KIT)
    const dark = presetsFor({ ...ARCADE_KIT, ground: 'dark' })
    expect(neon.length).toBe(dark.length)
    expect(neon.filter((p, i) => sameGradient(p, dark[i])).length).toBeLessThan(
      2,
    )
    expect(parseBrandKit({ ground: 'neon' }, STARTER_KIT).ground).toBe('neon')
    expect(parseBrandKit({ ground: 'plaid' }, STARTER_KIT).ground).toBe('dark')
  })
})

describe('arcade palette', () => {
  it('differs from Midnight in the main slots', async () => {
    const { ARCADE_KIT } = await import('@/brand.config')
    const { contrast } = await import('@/lib/template/brand')
    for (const k of ['ink', 'teal', 'purple', 'cobalt', 'white'] as const)
      expect(ARCADE_KIT.palette[k]).not.toBe(STARTER_KIT.palette[k])
    // A black theme: the deep slot is near-black too, and the default
    // background uses two different bright channel colors.
    const { presetsFor } = await import('@/lib/template/gradient')
    const { luminance } = await import('@/lib/template/brand')
    expect(luminance(ARCADE_KIT.palette.ink)).toBeLessThan(0.01)
    // The default background is the purple sunset.
    const [bg, a, b] = presetsFor(ARCADE_KIT)[0].colors
    expect(bg).toBe(ARCADE_KIT.palette.black)
    expect([a, b]).toEqual([
      ARCADE_KIT.palette.purple,
      ARCADE_KIT.palette.lilac,
    ])
    expect(
      contrast(ARCADE_KIT.palette.white, ARCADE_KIT.palette.ink),
    ).toBeGreaterThan(7)
  })
})

describe('example accents', () => {
  it('are clearly different hues in every example kit', async () => {
    const { EXAMPLE_KITS, ARCADE_KIT } = await import('@/brand.config')
    const { contrast } = await import('@/lib/template/brand')
    // Arcade's accent must not read as Midnight's red.
    const rgb = (h: string) =>
      [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
    const dist = (a: string, b: string) => {
      const [x, y] = [rgb(a), rgb(b)]
      return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
    }
    expect(
      dist(ARCADE_KIT.palette.red, STARTER_KIT.palette.red),
    ).toBeGreaterThan(150)
    for (const kit of EXAMPLE_KITS)
      expect(
        contrast(
          kit.palette.red,
          kit.ground === 'light' ? kit.palette.white : kit.palette.black,
        ),
      ).toBeGreaterThan(3)
  })
})

describe('kit colors', () => {
  it('cover every color a kit draws with, and stay between 5 and 9', async () => {
    const { EXAMPLE_KITS } = await import('@/brand.config')
    const { kitColors } = await import('./kit')
    const { presetsFor } = await import('@/lib/template/gradient')
    for (const kit of EXAMPLE_KITS) {
      const keys = kitColors(kit)
      expect(keys.length).toBeGreaterThanOrEqual(5)
      expect(keys.length).toBeLessThanOrEqual(9)
      const shown = new Set(keys.map((k) => kit.palette[k]))
      for (const p of presetsFor(kit))
        for (const c of p.colors) expect(shown.has(c)).toBe(true)
    }
  })
})
