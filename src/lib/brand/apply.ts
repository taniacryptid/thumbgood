/** Switching the active brand kit, and what that means for the open design. */

import type { BrandKit, PaletteKey } from './kit'
import { loadFonts } from './fonts'
import { loadLogoImages } from '@/lib/template/logo'
import { presetsFor, sameGradient } from '@/lib/template/gradient'
import type { DesignState } from '@/lib/template/state'

/** Loads a kit's fonts and logo images, so it can be drawn straight away. */
export const prepareBrand = (kit: BrandKit) =>
  Promise.all([loadFonts(kit.fonts), loadLogoImages(kit)])

/**
 * The design's gradient in the new brand. A preset becomes the same preset
 * of the new kit (so a light kit gets its light version). Otherwise each
 * color that was a slot of the old palette becomes the same slot of the new
 * one, so edits carry over. Colors outside the palette stay as they are.
 */
export function recolorDesign(
  d: DesignState,
  from: BrandKit,
  to: BrandKit,
): DesignState {
  const preset = presetsFor(from).findIndex((p) =>
    sameGradient(p, d.gradientSpec),
  )
  if (preset >= 0)
    return {
      ...d,
      gradientSpec: {
        ...structuredClone(presetsFor(to)[preset]),
        loop: d.gradientSpec.loop,
      },
    }
  const slot = new Map<string, PaletteKey>()
  for (const [k, hex] of Object.entries(from.palette))
    if (!slot.has(hex)) slot.set(hex, k as PaletteKey)
  const colors = d.gradientSpec.colors.map((c) => {
    const k = slot.get(c.toLowerCase())
    return k ? to.palette[k] : c
  }) as DesignState['gradientSpec']['colors']
  return { ...d, gradientSpec: { ...d.gradientSpec, colors } }
}
