import { describe, expect, it } from 'vitest'

import { STARTER_KIT as BRAND } from '@/brand.config'

import { framingFromGuides } from '@/components/generator/FaceMarker'

import { KIND_FORMATS, ratiosFor } from './formats'
import { copyNudges, hasNudges, similarSizes } from './positions'
import {
  applyKind,
  createDefaultDesign,
  createSpeaker,
  parseDesign,
} from './state'

/** The default design with a second speaker, for tests about neighbors. */
function twoSpeakers() {
  const d = createDefaultDesign()
  const guest = { ...createSpeaker('Guest'), id: 'sp-2' }
  return { ...d, speakers: [...d.speakers, guest] }
}

describe('kinds', () => {
  it('give the series cover its own size and the others the rest', () => {
    expect(KIND_FORMATS.cover).toEqual(['cover'])
    expect(KIND_FORMATS.event).not.toContain('cover')
    expect(KIND_FORMATS.event).toContain('square')
    expect(ratiosFor('event').find((r) => r.key === '1:1')?.formats).toEqual([
      'square',
      'card',
    ])
    expect(ratiosFor('cover').map((r) => r.key)).toEqual(['1:1'])
  })

  it('switch to the showcase look and back', () => {
    const showcase = applyKind(twoSpeakers(), 'showcase')
    expect(showcase.kind).toBe('showcase')
    expect(showcase.headshots).toBe('circles')
    expect(showcase.titleBox).toBe(true)
    // Untouched default text becomes the showcase's.
    expect(showcase.subtitle).toBe(BRAND.text.showcaseHeadline)
    const back = applyKind(showcase, 'event')
    expect(back.headshots).toBe('lineup')
    expect(back.titleBox).toBe(false)
    expect(back.logo2026).toBe('full')
  })

  it('keep text the user typed', () => {
    const d = { ...twoSpeakers(), subtitle: 'My own headline' }
    expect(applyKind(d, 'showcase').subtitle).toBe('My own headline')
  })

  it('load from saved designs, defaulting to an event promo', () => {
    expect(parseDesign({})?.kind).toBe('event')
    expect(parseDesign({ kind: 'cover' })?.kind).toBe('cover')
    expect(parseDesign({ kind: 'nope', headshots: 'tiles' })).toMatchObject({
      kind: 'event',
      headshots: 'tiles',
    })
    expect(parseDesign({ ringColor: 'pink' })?.ringColor).toBe('pink')
    expect(parseDesign({ ringColor: '#123456' })?.ringColor).toBe('auto')
  })
})

describe('photo positions', () => {
  it('copy to the sizes with the same shape, scaled', () => {
    expect(similarSizes('square', KIND_FORMATS.event)).toEqual(['card'])
    expect(similarSizes('wide', KIND_FORMATS.event)).toEqual(['og'])
    const d = twoSpeakers()
    d.speakers[0].adjust.wide = { x: 180, y: -94, scale: 1.2 }
    expect(hasNudges(d, 'wide')).toBe(true)
    const out = copyNudges(d, 'wide', ['og'])
    expect(out.speakers[0].adjust.og).toEqual({ x: 120, y: -63, scale: 1.2 })
    expect(out.speakers[1].adjust.og).toEqual({ x: 0, y: 0, scale: 1 })
  })
})

describe('mark face', () => {
  it('builds the head from the eye and chin lines', () => {
    const fr = framingFromGuides(
      { eyes: 0.4, chin: 0.6, cx: 0.45 },
      { w: 1000, h: 1000 },
      { top: 0.1, eyes: 0.3, chin: 0.5, cx: 0.5, width: 0.32 },
    )
    expect(fr.eyes).toBe(0.4)
    expect(fr.chin).toBe(0.6)
    expect(fr.cx).toBe(0.45)
    expect(fr.top).toBeCloseTo(0.14, 5)
    // The previous head width to face ratio (1.6) is kept.
    expect(fr.width).toBeCloseTo(0.32, 5)
  })
})
