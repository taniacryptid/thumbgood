import { describe, expect, it } from 'vitest'
import { layoutFor } from './render-2026'
import { createDefaultDesign, type DesignState } from './state'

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

const design = (over: Partial<DesignState>): DesignState => ({
  ...createDefaultDesign(),
  title: 'Live Workshop:',
  subtitle: 'Ship faster',
  textPosition: 'topcenter',
  // Fixed colors, since jsdom can't sample the gradient.
  textTone: 'light',
  headlineRed: false,
  ...over,
})

describe('logo beside the label', () => {
  it('sets the logo in the label row, centered with it', () => {
    const p = layoutFor(fakeCtx(), 'square', design({ logoBesideLabel: true }))
    const label = p.text!.areas.find((a) => a.key === 'label')!.box
    const logo = p.logo!
    expect(p.logoBeside).toBe(true)
    // Left of the label, vertically centered on it.
    expect(logo.x + logo.w).toBeLessThan(label[0])
    expect(logo.y).toBeLessThan(label[1] + 1)
    expect(logo.y + logo.h).toBeGreaterThan(label[3] - 1)
    // The row is centered on the canvas.
    const left = logo.x
    const right = label[2]
    expect(Math.abs((left + right) / 2 - 600)).toBeLessThan(2)
    // The logo and text share a color.
    expect(p.logoTone).toBe(p.textTone)
  })

  it('keeps the logo in its corner without a label or Top center', () => {
    const corner = layoutFor(fakeCtx(), 'square', design({}))
    const noLabel = layoutFor(
      fakeCtx(),
      'square',
      design({ logoBesideLabel: true, subtitle: '' }),
    )
    const notCentered = layoutFor(
      fakeCtx(),
      'square',
      design({ logoBesideLabel: true, textPosition: 'top' }),
    )
    for (const p of [noLabel, notCentered]) {
      expect(p.logoBeside).toBe(false)
      expect(p.logo!.x).toBe(corner.logo!.x)
      expect(p.logo!.y).toBe(corner.logo!.y)
    }
  })

  it('puts the logo inside the title box', () => {
    const p = layoutFor(
      fakeCtx(),
      'square',
      design({ logoBesideLabel: true, titleBox: true }),
    )
    const [x0, y0, x1, y1] = p.text!.box!
    const l = p.logo!
    expect(l.x).toBeGreaterThan(x0)
    expect(l.y).toBeGreaterThan(y0)
    expect(l.x + l.w).toBeLessThan(x1)
    expect(l.y + l.h).toBeLessThan(y1)
  })
})

describe('logo color', () => {
  it('is white, pure black or Poster red', async () => {
    const { logoHex, LOGO_HEX } = await import('./logo')
    const { PALETTE } = await import('./brand')
    expect(logoHex('auto', 'light')).toBe(PALETTE.white)
    // Black is pure black, not the text's Night black.
    expect(logoHex('auto', 'dark')).toBe('#000000')
    expect(LOGO_HEX.black).not.toBe(PALETTE.black)
    expect(logoHex('red', 'light')).toBe(PALETTE.red)
  })

  it('defaults to Auto and keeps a saved choice', async () => {
    const { parseDesign } = await import('./state')
    expect(parseDesign({})?.logoColor).toBe('auto')
    expect(parseDesign({ logoColor: 'red' })?.logoColor).toBe('red')
    expect(parseDesign({ logoColor: 'gold' })?.logoColor).toBe('auto')
  })
})

describe('default host', () => {
  it('starts designs with the brand kit’s host, linked to their photo', async () => {
    const { createDefaultDesign } = await import('./state')
    const { applyBrand } = await import('./brand')
    const { STARTER_KIT } = await import('@/brand.config')
    expect(createDefaultDesign().speakers[0].teamId).toBe('taniacryptid')
    const person = { id: 'p-1', name: 'Sam', role: 'Host', photo: '/sam.png' }
    applyBrand({ ...STARTER_KIT, people: [person], hostId: 'p-1' })
    try {
      const sp = createDefaultDesign().speakers[0]
      expect(sp).toMatchObject({ teamId: 'p-1', name: 'Sam', role: 'Host' })
    } finally {
      applyBrand(STARTER_KIT)
    }
  })
})
