import { describe, expect, it } from 'vitest'

import { STARTER_KIT as BRAND } from '@/brand.config'

import { PALETTE, contrast } from './brand'
import { FORMATS, KIND_FORMATS } from './formats'
import { GRADIENT_PRESETS, presetSpec } from './gradient'
import {
  bannerColors,
  fitHeadline,
  layoutStackedHeadline,
  parseHeadline,
} from './render-thumbnail'
import {
  THUMB_BACKING,
  applyKind,
  createDefaultDesign,
  parseDesign,
} from './state'

/** Enough of a 2D context for text layout: each letter is 0.6em wide. */
function fakeCtx() {
  let size = 10
  const ctx = {
    get font() {
      return `${size}px`
    },
    set font(v: string) {
      size = Number(/(\d+(?:\.\d+)?)px/.exec(v)?.[1] ?? 10)
    },
    letterSpacing: '0px',
    measureText: (t: string) => ({ width: t.length * size * 0.6 }),
  }
  return ctx as unknown as CanvasRenderingContext2D
}

const lineText = (l: { segments: { text: string }[] }) =>
  l.segments.map((s) => s.text).join('')

describe('thumbnail headline', () => {
  it('reads *asterisks* as highlights and keeps line breaks', () => {
    const words = parseHeadline('Ship it with *AI agents*\nnow')
    expect(words.map((w) => w.parts.map((p) => p.text).join(''))).toEqual([
      'Ship',
      'it',
      'with',
      'AI',
      'agents',
      'now',
    ])
    expect(words.map((w) => w.parts[0].hi)).toEqual([
      false,
      false,
      false,
      true,
      true,
      false,
    ])
    expect(words[5].br).toBe(true)
  })

  it('breaks evenly and keeps a highlight on one line', () => {
    const fit = fitHeadline(
      fakeCtx(),
      parseHeadline('Ship it with *AI agents*'),
      100,
      900,
      (px) => `${px}px`,
      () => 0,
    )
    expect(fit.size).toBe(100)
    expect(fit.lines.map(lineText)).toEqual(['Ship it with', 'AI agents'])
    // Neighboring highlighted words share one chip.
    expect(fit.lines[1].segments.filter((s) => s.hi)).toHaveLength(1)
  })

  it('shrinks a long headline to fit two lines', () => {
    const fit = fitHeadline(
      fakeCtx(),
      parseHeadline('Everything you need to know about agent experience'),
      100,
      900,
      (px) => `${px}px`,
      () => 0,
    )
    expect(fit.size).toBeLessThan(100)
    expect(fit.lines).toHaveLength(2)
    expect(Math.max(...fit.lines.map((l) => l.width))).toBeLessThanOrEqual(900)
  })
})

describe('video thumbnail kind', () => {
  it('has its own size and looks, and gives them back when leaving', () => {
    expect(KIND_FORMATS.thumbnail).toEqual(['thumb'])
    expect(KIND_FORMATS.event).not.toContain('thumb')
    const thumb = applyKind(createDefaultDesign(), 'thumbnail')
    expect(thumb).toMatchObject({
      kind: 'thumbnail',
      blackAndWhite: false,
      headlineWeight: 600,
      logoPosition: 'tr',
      subtitle: BRAND.text.thumbnailHeadline,
    })
    const back = applyKind(thumb, 'event')
    expect(back).toMatchObject({
      blackAndWhite: false,
      headlineWeight: 600,
      logoPosition: 'tl',
      subtitle: createDefaultDesign().subtitle,
    })
  })

  it('loads its settings, with defaults for anything invalid', () => {
    expect(
      parseDesign({
        kind: 'thumbnail',
        thumbLook: 'gradient',
        thumbSpeaker: 'x',
      }),
    ).toMatchObject({
      kind: 'thumbnail',
      thumbLook: 'gradient',
      thumbSpeaker: 'center',
      thumbOutline: true,
      thumbLabelBox: true,
    })
    expect(parseDesign({ thumbLabelBox: false })?.thumbLabelBox).toBe(false)
    // The Screen look is gone: saved designs that used it open on Gradient,
    // and its terminal and code fields are dropped.
    const old = parseDesign({
      thumbLook: 'screen',
      thumbCard: 'code',
      thumbCardText: 'x',
    })!
    expect(old.thumbLook).toBe('gradient')
    expect('thumbCard' in old).toBe(false)
    expect('thumbCardText' in old).toBe(false)
  })

  it('starts with backing behind the headline, and takes it back off', () => {
    const thumb = applyKind(createDefaultDesign(), 'thumbnail')
    expect(thumb.backing).toBe(THUMB_BACKING)
    expect(applyKind(thumb, 'event').backing).toBe(0)
    // Backing the user set is kept.
    expect(applyKind({ ...thumb, backing: 0.2 }, 'event').backing).toBe(0.2)
  })
})

describe('banner and portrait looks', () => {
  const thumb = (look: 'banner' | 'portrait') => ({
    ...applyKind(createDefaultDesign(), 'thumbnail'),
    thumbLook: look,
  })

  it('load from saved designs', () => {
    expect(parseDesign({ thumbLook: 'banner' })?.thumbLook).toBe('banner')
    expect(parseDesign({ thumbLook: 'portrait' })?.thumbLook).toBe('portrait')
  })

  it('letters the banner in palette colors that read on Off-black', () => {
    for (let i = 0; i < GRADIENT_PRESETS.length; i++) {
      const s = { ...thumb('banner'), gradientSpec: presetSpec(i) }
      const colors = bannerColors(s)
      expect(colors.length).toBeGreaterThanOrEqual(2)
      for (const c of colors) {
        expect(Object.values(PALETTE)).toContain(c)
        expect(contrast(c, PALETTE.black)).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('stacks the portrait headline, each line filling the column', () => {
    const f = FORMATS.thumb
    const s = { ...thumb('portrait'), thumbSpeaker: 'left' as const }
    const hl = layoutStackedHeadline(
      fakeCtx(),
      f,
      s,
      parseHeadline('Production LLMs'),
      [],
    )
    expect(hl.lines.map(lineText)).toEqual(['Production', 'LLMs'])
    const sizes = hl.perLine!.map((l) => l.size)
    // The short line is set larger, and both stay in the right half.
    expect(sizes[1]).toBeGreaterThan(sizes[0])
    expect(hl.box[0]).toBeGreaterThanOrEqual(f.w * 0.55 - 1)
    expect(hl.box[2]).toBeLessThanOrEqual(f.w - f.layout.pad + 1)
    expect(hl.box[1]).toBeGreaterThanOrEqual(f.layout.pad)
    expect(hl.box[3]).toBeLessThanOrEqual(f.h)
  })

  it('keeps typed line breaks in the stack', () => {
    const hl = layoutStackedHeadline(
      fakeCtx(),
      FORMATS.thumb,
      thumb('portrait'),
      parseHeadline('Ship it\nwith *AI agents*'),
      [],
    )
    expect(hl.lines.map(lineText)).toEqual(['Ship it', 'with AI agents'])
  })
})
