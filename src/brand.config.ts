/**
 * The starter brand kit: taniacryptid's own brand, shown as the example of
 * what a kit holds (colors, fonts, starting text and a saved person) before
 * visitors set up their own. New kits start from its look but not its
 * people (see `fromStarter`).
 *
 * Signed-in users make their own kits in the app (Brand kit, in Start), so
 * this file is only the starting point and the fallback for anything a saved
 * kit leaves out. See src/lib/brand/kit.ts for what each field does.
 */

import type { BrandKit } from '@/lib/brand/kit'
import { STARTER_ID } from '@/lib/brand/kit'
import { LOGO_ARTWORK } from './brand.logo'

export const STARTER_KIT: BrandKit = {
  id: STARTER_ID,
  name: 'taniacryptid',
  /**
   * The 18 palette slots. Keep `black` and `ink` very dark and `mist` and
   * `white` very light: text is `white` or `black`, and boxes, circles and
   * tags use `black` to `ink`. `red` is the accent.
   */
  palette: {
    black: '#07080d',
    ink: '#0f1630',
    red: '#e3162b',
    orange: '#ff5a3c',
    peach: '#f2b49a',
    gold: '#ffc94d',
    lime: '#d42a83',
    green: '#b8c4d6',
    turquoise: '#6ea8ff',
    sky: '#a9c6ff',
    teal: '#1c2f6b',
    cobalt: '#2747c9',
    purple: '#5b1a6e',
    lilac: '#ff7ab8',
    plum: '#2a0f3d',
    pink: '#a10f26',
    mist: '#e6e9f2',
    white: '#ffffff',
  },
  paletteNames: {
    black: 'Night black',
    ink: 'Midnight navy',
    red: 'Poster red',
    orange: 'Hot coral',
    peach: 'Skin tone',
    gold: 'Tungsten',
    lime: 'Magenta',
    green: 'Chrome',
    turquoise: 'Mirror blue',
    sky: 'Ice blue',
    teal: 'Deep blue',
    cobalt: 'Aviator blue',
    purple: 'Ultraviolet',
    lilac: 'Laser pink',
    plum: 'Bruise',
    pink: 'Blood red',
    mist: 'Smoke white',
    white: 'White',
  },
  /** Font library IDs (src/lib/brand/fonts.ts). */
  fonts: {
    display: 'libre-franklin',
    label: 'archivo',
    sans: 'inter',
    mono: 'jetbrains-mono',
  },
  /** A sparkle placeholder (brand.logo.ts) until a kit uploads its own. */
  logo: LOGO_ARTWORK,
  logoBlack: '#000000',
  text: {
    eventTitle: 'godzilla said put something here',
    eventHeadline: 'BE STRANGE.',
    showcaseHeadline: 'THE MIDNIGHT SHOW',
    showcaseDetails: 'An independent production',
    coverTitle: 'TANIACRYPTID PRESENTS',
    coverHeadline: 'AFTER HOURS',
    thumbnailTitle: 'TANIACRYPTID / ON AIR',
    thumbnailHeadline: 'STAY A LITTLE *STRANGE*',
  },
  /** The example person: a cut-out in public/speakers/, with measured framing. */
  people: [
    {
      id: 'taniacryptid',
      name: 'Tania',
      role: '',
      photo: '/speakers/taniacryptid.png',
      // Hair top, eye line, chin, face center and head width, measured on
      // the 1000×1000 cut-out.
      framing: { top: 0.04, eyes: 0.435, chin: 0.71, cx: 0.53, width: 0.54 },
    },
  ],
  hostId: 'taniacryptid',
}

/** The sans font's cap height, in em, used to line text up (Inter's is about 0.73). */
export const CAP_HEIGHT = 0.72

/**
 * A new kit based on the starter: its look and text, without the example
 * person, so nobody's own brand starts with someone else's face.
 */
export const fromStarter = (kit: BrandKit): BrandKit =>
  kit.id === STARTER_ID
    ? {
        ...kit,
        people: kit.people.filter(
          (p) => !STARTER_KIT.people.some((q) => q.id === p.id),
        ),
        hostId: null,
      }
    : kit
