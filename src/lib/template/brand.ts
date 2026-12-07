import { STARTER_KIT } from '@/brand.config'
import type { BrandKit, PaletteKey } from '@/lib/brand/kit'

/**
 * The active brand kit. Every renderer reads the brand from here at draw
 * time, so switching kits (`applyBrand`) changes everything at once.
 *
 * The one rule that keeps this working: read brand values when drawing,
 * never copy them into module-level constants. Modules that derive tables
 * from the brand (fonts, logo, gradient presets) rebuild them in an
 * `onBrandChange` listener, as `export let` bindings, which importers see
 * update.
 */
let active: BrandKit = STARTER_KIT

/** The palette, updated in place when the brand changes. */
export const PALETTE: Record<PaletteKey, string> = { ...STARTER_KIT.palette }

export type PaletteColor = PaletteKey

export const PALETTE_NAMES: Record<PaletteColor, string> = {
  ...STARTER_KIT.paletteNames,
}

/** Text colors: light on dark, dark on light. */
export let TEXT_LIGHT = PALETTE.white
export let TEXT_DARK = PALETTE.black

const listeners: (() => void)[] = []

/** Runs `fn` now and whenever the brand changes. */
export function onBrandChange(fn: () => void) {
  listeners.push(fn)
  fn()
}

export const getBrand = () => active

/** Makes `kit` the brand every renderer draws with. */
export function applyBrand(kit: BrandKit) {
  active = kit
  Object.assign(PALETTE, kit.palette)
  Object.assign(PALETTE_NAMES, kit.paletteNames)
  TEXT_LIGHT = PALETTE.white
  TEXT_DARK = PALETTE.black
  for (const fn of listeners) fn()
}

/** WCAG relative luminance of a #rrggbb color. */
export function luminance(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

/** WCAG contrast ratio between two #rrggbb colors. */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
