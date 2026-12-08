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
import { STARTER_ID, isExample } from '@/lib/brand/kit'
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
  ground: 'dark',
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
 * The same brand in a light, retro print feel, after the Sakura Chroma
 * template (a 1970s Japanese cassette-package look): warm cream paper,
 * warm-brown ink instead of black, and six flat primaries (stamp red,
 * sakura pink, sunset orange, mustard, grass green and tape blue) for
 * ribbons and petal blobs. Condensed black display type, Albert Sans for
 * labels and body, JetBrains Mono for details.
 */
export const PAPER_KIT: BrandKit = {
  ...STARTER_KIT,
  id: 'example-paper',
  name: 'vintage paper',
  palette: {
    black: '#3a2516',
    // The same brown, so Paper has one dark color.
    ink: '#3a2516',
    red: '#e5392a',
    orange: '#f09131',
    peach: '#f2b49a',
    gold: '#f0bc2a',
    lime: '#3d9f47',
    green: '#c9b88e',
    turquoise: '#5fb3a8',
    sky: '#3f8bc4',
    teal: '#2c4a5e',
    cobalt: '#2f5d8a',
    purple: '#5a3a5e',
    lilac: '#e54489',
    plum: '#2e1c24',
    pink: '#a8281c',
    mist: '#e5d6b0',
    white: '#f1e6cb',
  },
  paletteNames: {
    black: 'Ink brown',
    ink: 'Ink brown',
    red: 'Stamp red',
    orange: 'Sunset orange',
    peach: 'Skin tone',
    gold: 'Mustard',
    lime: 'Grass green',
    green: 'Kraft',
    turquoise: 'Mint',
    sky: 'Tape blue',
    teal: 'Harbor blue',
    cobalt: 'Stamp blue',
    purple: 'Violet ink',
    lilac: 'Sakura pink',
    plum: 'Dried wine',
    pink: 'Deep red',
    mist: 'Kraft paper',
    white: 'Cream paper',
  },
  fonts: {
    display: 'big-shoulders-display',
    label: 'albert-sans',
    sans: 'albert-sans',
    mono: 'jetbrains-mono',
  },
  logoBlack: '#3a2516',
  // Light backgrounds: cream paper with ribbons and petal blobs, brown text.
  ground: 'light',
  text: {
    eventTitle: 'side a: dear godzilla',
    eventHeadline: 'WISH YOU WERE HUGE.',
    showcaseHeadline: 'LETTERS FROM THE DEEP',
    showcaseDetails: 'Recorded live, side A and B',
    coverTitle: 'TANIACRYPTID TAPES',
    coverHeadline: 'DEAR MONSTER',
    thumbnailTitle: 'TANIACRYPTID / SIDE A',
    thumbnailHeadline: 'A MIXTAPE FOR *GODZILLA*',
  },
}

/**
 * The same brand in a retro game feel, from taniacryptid.netlify.app: night
 * black, channel red, mustard, teal, power-up green and hot pink. Pixel
 * headlines and mono labels, as on the site and the editor's Arcade theme.
 */
export const ARCADE_KIT: BrandKit = {
  ...STARTER_KIT,
  id: 'example-arcade',
  name: 'retro bit',
  // 8-bit backgrounds: bands, glows and a synth sunset on night black,
  // drawn in big dithered pixels like the site's TV.
  ground: 'neon',
  palette: {
    black: '#04050b',
    ink: '#111119',
    // The accent (headlines, the logo's Accent color, the hard stripe) is
    // power-up green, as in the editor's Arcade theme, so it never reads as
    // the taniacryptid kit's red. Channel red is still in the kit, in the
    // slot the glows use.
    red: '#4dff5e',
    orange: '#ff8a1f',
    peach: '#f8b878',
    gold: '#ffd400',
    lime: '#ff2b3a',
    green: '#a9b0cc',
    turquoise: '#00e8d5',
    sky: '#35c6ff',
    teal: '#00524f',
    cobalt: '#3a4dff',
    purple: '#8b2bff',
    lilac: '#ff3ccf',
    plum: '#1a0b2e',
    pink: '#b0102a',
    // The same as Paper, so Arcade has one light color.
    mist: '#fff6e5',
    white: '#fff6e5',
  },
  paletteNames: {
    black: 'Night',
    ink: 'Cabinet black',
    red: 'Power-up green',
    orange: 'Fireball',
    peach: 'Skin tone',
    gold: 'Mustard',
    lime: 'Channel red',
    green: 'Scanline grey',
    turquoise: 'Teal',
    sky: 'Sky',
    teal: 'Deep teal',
    cobalt: 'Joystick blue',
    purple: 'Grape soda',
    lilac: 'Hot pink',
    plum: 'Void',
    pink: 'Game over',
    mist: 'Screen glow',
    white: 'Paper',
  },
  fonts: {
    display: 'pixelify-sans',
    label: 'jetbrains-mono',
    sans: 'instrument-sans',
    mono: 'jetbrains-mono',
  },
  text: {
    eventTitle: 'player one, press start',
    eventHeadline: 'INSERT COIN.',
    showcaseHeadline: 'HIGH SCORE SHOW',
    showcaseDetails: 'Now playing on channel 4',
    coverTitle: 'TANIACRYPTID ARCADE',
    coverHeadline: 'CONTINUE?',
    thumbnailTitle: 'TANIACRYPTID / CH 04',
    thumbnailHeadline: 'BOSS LEVEL *UNLOCKED*',
  },
}

/** The example kits, light to dark, as in the theme toggle. */
export const EXAMPLE_KITS: BrandKit[] = [PAPER_KIT, STARTER_KIT, ARCADE_KIT]

export const exampleById = (id: string) => EXAMPLE_KITS.find((k) => k.id === id)

/**
 * A new kit based on an example: its look and text, without the example
 * person, so nobody's own brand starts with someone else's face.
 */
export const fromStarter = (kit: BrandKit): BrandKit =>
  isExample(kit)
    ? {
        ...kit,
        people: kit.people.filter(
          (p) => !STARTER_KIT.people.some((q) => q.id === p.id),
        ),
        hostId: null,
      }
    : kit
