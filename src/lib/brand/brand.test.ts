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
