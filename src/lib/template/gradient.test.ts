import { describe, expect, it } from 'vitest'

import { STARTER_KIT as BRAND } from '@/brand.config'

import { readPresetJson } from './export'
import {
  DEFAULT_GRADIENT,
  GRADIENT_PRESETS,
  describeSpec,
  isHardEdge,
  isOnBrand,
  matchPreset,
  normalizeColor,
  presetSpec,
  sanitizeSpec,
  shuffleGradient,
} from './gradient'
import { FORMATS, FORMAT_ORDER, RATIOS, isCover, ratioOf } from './formats'
import {
  applyKind,
  createDefaultDesign,
  defaultAdjust,
  parseDesign,
} from './state'

describe('gradient settings', () => {
  it('reads colors as hex or palette names, like the generator', () => {
    expect(normalizeColor('#06f')).toBe('#0066ff')
    expect(normalizeColor('065EFF')).toBe('#065eff')
    expect(normalizeColor('cobalt')).toBe(BRAND.palette.cobalt)
    expect(normalizeColor('Deep blue')).toBe(BRAND.palette.teal)
    expect(normalizeColor('transparent')).toBeNull()
  })

  it('knows the approved trios in any order', () => {
    const [a, b, c] = GRADIENT_PRESETS[0].colors
    expect(isOnBrand([c, a, b])).toBe(true)
    expect(isOnBrand(['#123456', a, b])).toBe(false)
  })

  it('only shuffles to approved trios', () => {
    for (let i = 0; i < 50; i++) {
      expect(isOnBrand(shuffleGradient().colors)).toBe(true)
    }
  })

  it('fills in and clamps imported settings', () => {
    const base = presetSpec(4)
    const g = sanitizeSpec(
      { mode: 'radial', colors: ['lime', 'nope', '#fff'], grain: 9 },
      base,
    )!
    expect(g.mode).toBe('radial')
    expect(g.colors).toEqual([BRAND.palette.lime, base.colors[1], '#ffffff'])
    expect(g.grain).toBe(0.5)
    expect(g.points).toEqual(base.points)
    expect(sanitizeSpec('nope')).toBeNull()
  })

  it('matches presets regardless of loop length, and -1 once edited', () => {
    expect(matchPreset({ ...presetSpec(6), loop: 14 })).toBe(6)
    expect(matchPreset({ ...presetSpec(6), angle: 12 })).toBe(-1)
  })
})

describe('sizes', () => {
  it('puts every size in exactly one ratio group, close to its shape', () => {
    expect(new Set(FORMAT_ORDER).size).toBe(FORMAT_ORDER.length)
    expect(FORMAT_ORDER).toHaveLength(Object.keys(FORMATS).length)
    for (const r of RATIOS) {
      expect(r.formats.length).toBeGreaterThan(0)
      for (const key of r.formats) {
        const f = FORMATS[key]
        expect(ratioOf(key).key).toBe(r.key)
        // Within 4% of the group's nominal ratio.
        expect(Math.abs(f.w / f.h / (r.w / r.h) - 1)).toBeLessThan(0.04)
      }
    }
  })

  it('has every size, each with a photo nudge slot', () => {
    expect([...FORMAT_ORDER].sort()).toEqual(
      [
        'square',
        'cover',
        'portrait',
        'story',
        'wide',
        'stream',
        'og',
        'card',
        'thumb',
      ].sort(),
    )
    for (const key of FORMAT_ORDER) {
      expect(FORMATS[key].key).toBe(key)
      expect(defaultAdjust()[key]).toEqual({ x: 0, y: 0, scale: 1 })
    }
    expect([FORMATS.portrait.w, FORMATS.portrait.h]).toEqual([1080, 1350])
    expect([FORMATS.story.w, FORMATS.story.h]).toEqual([1080, 1920])
    expect([FORMATS.og.w, FORMATS.og.h]).toEqual([1200, 630])
    expect([FORMATS.card.w, FORMATS.card.h]).toEqual([424, 410])
  })

  it('offers a podcast and playlist cover in the 1:1 group', () => {
    const f = FORMATS.cover
    // Apple Podcasts and Spotify recommend 3000×3000.
    expect([f.w, f.h]).toEqual([3000, 3000])
    expect(ratioOf('cover').key).toBe('1:1')
    expect(isCover('cover')).toBe(true)
    expect(FORMAT_ORDER.filter(isCover)).toEqual(['cover'])
    // A headline of at least 12% of the height, for small tiles.
    expect(f.layout.text.headlineSize / f.h).toBeGreaterThanOrEqual(0.12)
    expect(f.layout.pad / f.w).toBeCloseTo(0.08)
  })
})

describe('saved designs', () => {
  it('turns an old preset number and grain into gradient settings', () => {
    const d = parseDesign({ gradient: 6, grain: 1, snap: true })!
    expect(d.gradientSpec.colors).toEqual(GRADIENT_PRESETS[6].colors)
    expect(d.gradientSpec.grain).toBeCloseTo(GRADIENT_PRESETS[6].grain * 2)
    expect(d.textPosition).toBe('auto')
    expect(d.logoPosition).toBe('tl')
    // New sizes get their own nudge slots.
    expect(d.speakers[0].adjust.story).toEqual({ x: 0, y: 0, scale: 1 })
    expect(d.speakers[0].adjust.cover).toEqual({ x: 0, y: 0, scale: 1 })
    expect(d.episode).toBe('')
  })

  it('keeps the episode number', () => {
    expect(parseDesign({ episode: 'EP 12', snap: true })!.episode).toBe('EP 12')
    expect(parseDesign({ episode: 12, snap: true })!.episode).toBe('')
  })
})

describe('Preset JSON', () => {
  it('opens the gradient generator’s file', () => {
    const current = createDefaultDesign()
    const res = readPresetJson(
      {
        gradient: { ...presetSpec(2), format: 'story' },
        text: {
          label: 'Studio',
          headline: 'Build what’s next',
          body: 'Hello',
          layout: 'center',
          weight: 600,
          color: 'dark',
          backing: 0.4,
          logo: 'mark',
          logoPos: 'br',
          logoSize: 0.1,
        },
        textColor: '#14161a',
      },
      current,
    )!
    expect(res.format).toBe('story')
    expect(matchPreset(res.design.gradientSpec)).toBe(2)
    expect(res.design.title).toBe('Studio')
    expect(res.design.subtitle).toBe('Build what’s next')
    expect(res.design.body).toBe('Hello')
    expect(res.design.textPosition).toBe('center')
    expect(res.design.headlineWeight).toBe(600)
    expect(res.design.textTone).toBe('dark')
    expect(res.design.backing).toBe(0.4)
    expect(res.design.logo2026).toBe('mark')
    expect(res.design.logoPosition).toBe('br')
    expect(res.design.logoSize).toBe(0.1)
    // Speakers are kept.
    expect(res.design.speakers).toBe(current.speakers)
  })

  it('opens its own file and rejects others', () => {
    const d = { ...createDefaultDesign(), body: 'Saved body' }
    const res = readPresetJson(
      { design: d, format: 'og' },
      createDefaultDesign(),
    )!
    expect(res.design.body).toBe('Saved body')
    expect(res.format).toBe('og')
    expect(readPresetJson({ hello: 1 }, d)).toBeNull()
  })
})

describe('poster looks', () => {
  it('sets the headline in Poster red by default', () => {
    const d = createDefaultDesign()
    expect(d.headlineRed).toBe(true)
    expect(parseDesign({ headlineRed: false })?.headlineRed).toBe(false)
    expect(parseDesign({})?.headlineRed).toBe(true)
  })

  it('always sets the headline in the poster display font', () => {
    expect(createDefaultDesign().headlineFont).toBe('display')
    expect(parseDesign({ headlineFont: 'sans' })?.headlineFont).toBe('display')
    expect(parseDesign({ headlineFont: 'mono' })?.headlineFont).toBe('display')
    expect(applyKind(createDefaultDesign(), 'showcase').headlineFont).toBe(
      'display',
    )
  })

  it('keeps the presets simple and names them plainly', () => {
    expect(GRADIENT_PRESETS).toHaveLength(7)
    expect(describeSpec(presetSpec(1))).toBe('Night black (flat)')
    expect(isHardEdge(presetSpec(4))).toBe(true)
    expect(describeSpec(presetSpec(4))).toBe(
      'Midnight navy and Poster red (hard linear)',
    )
    expect(isHardEdge(presetSpec(0))).toBe(false)
  })

  it('shuffles mostly to soft gradients, always on brand', () => {
    const runs = Array.from({ length: 200 }, () => shuffleGradient())
    const hard = runs.filter(isHardEdge).length
    expect(hard).toBeGreaterThan(10)
    expect(hard).toBeLessThan(100)
    for (const g of runs) expect(isOnBrand(g.colors)).toBe(true)
  })

  it('keeps the default gradient for the video thumbnail', () => {
    const d = createDefaultDesign()
    expect(matchPreset(d.gradientSpec)).toBe(DEFAULT_GRADIENT)
    const thumb = applyKind(d, 'thumbnail')
    expect(matchPreset(thumb.gradientSpec)).toBe(DEFAULT_GRADIENT)
    const back = applyKind(thumb, 'event')
    expect(matchPreset(back.gradientSpec)).toBe(DEFAULT_GRADIENT)
  })
})
