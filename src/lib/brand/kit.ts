/**
 * A brand kit: everything the artwork draws that belongs to a brand. The
 * starter kit (brand.config.ts) is what everyone starts with; signed-in users
 * save their own kits to the database. Every kit, whether built in, loaded
 * from the server or edited in the browser, goes through `parseBrandKit`.
 */

import type { Framing } from '@/lib/template/framing'
import { fontById } from './fonts'

/**
 * The palette's 18 slots. Keys are IDs the code uses, not promises about
 * hue: users change the colors and names, never the keys.
 */
export const PALETTE_KEYS = [
  'black',
  'ink',
  'red',
  'orange',
  'peach',
  'gold',
  'lime',
  'green',
  'turquoise',
  'sky',
  'teal',
  'cobalt',
  'purple',
  'lilac',
  'plum',
  'pink',
  'mist',
  'white',
] as const

export type PaletteKey = (typeof PALETTE_KEYS)[number]

/**
 * What the layouts use each slot for. The brand editor shows these slots
 * first, by role; the rest are extra colors for gradients and accents.
 */
export const PALETTE_ROLES: { key: PaletteKey; role: string; hint: string }[] =
  [
    { key: 'black', role: 'Dark', hint: 'Dark text, name tags, frames' },
    { key: 'ink', role: 'Deep', hint: 'Boxes, circles, dark grounds' },
    { key: 'white', role: 'Light', hint: 'Light text' },
    { key: 'mist', role: 'Soft light', hint: 'Light boxes and tiles' },
    { key: 'red', role: 'Accent', hint: 'Accent headline and logo' },
    { key: 'teal', role: 'Dark accent', hint: 'Used in background presets' },
    {
      key: 'cobalt',
      role: 'Bright accent',
      hint: 'Used in background presets',
    },
  ]

/**
 * Logo artwork, drawn in one color. Either SVG path data (`path`) or an
 * image (`image`: a URL or data URL) whose transparency is the shape.
 */
export interface LogoArt {
  width: number
  height: number
  path?: string
  image?: string
}

/** A saved headshot, offered in every speaker card. */
export interface BrandPerson {
  id: string
  name: string
  role: string
  /** A URL or data URL of the photo, ideally a cut-out PNG. */
  photo: string
  /** Where the head sits, as fractions of the photo. */
  framing?: Framing
}

export interface BrandText {
  eventTitle: string
  eventHeadline: string
  showcaseHeadline: string
  showcaseDetails: string
  coverTitle: string
  coverHeadline: string
  thumbnailTitle: string
  /** Words in *asterisks* are highlighted on the thumbnail. */
  thumbnailHeadline: string
}

export interface BrandKit {
  /** An EXAMPLE_IDS entry for the built-in kits, otherwise the database ID. */
  id: string
  name: string
  palette: Record<PaletteKey, string>
  paletteNames: Record<PaletteKey, string>
  /** Font library IDs (see fonts.ts) for each role. */
  fonts: { display: string; label: string; sans: string; mono: string }
  logo: { mark: LogoArt; full: LogoArt; wordmark: LogoArt }
  /** The logo's "black": pure black by default, not the text's dark. */
  logoBlack: string
  /**
   * Which background presets the kit gets: dark (Dark and Deep, with light
   * text), light (Light and Soft light, with dark text) or neon (Dark with
   * the bright accents in hard bands, synth sunsets and glows).
   */
  ground: Ground
  text: BrandText
  people: BrandPerson[]
  /** The person new designs start with, if any. */
  hostId: string | null
}

export type Ground = 'dark' | 'light' | 'neon'
export const GROUNDS: Ground[] = ['dark', 'light', 'neon']

/**
 * The colors a kit actually uses, by background set: the text and box
 * colors every layout draws with, plus the ones its background presets are
 * built from. Every place that shows a kit's colors (the kit list, the kit
 * editor, the gradient and ring pickers) shows only these, so a kit is never
 * more than 9 colors. The other palette slots are kept for older saved kits
 * and designs but aren't shown.
 */
export const KIT_COLORS: Record<Ground, PaletteKey[]> = {
  dark: ['black', 'ink', 'white', 'mist', 'red', 'teal', 'cobalt'],
  // Light kits use one dark (ink is drawn rarely on light grounds).
  light: [
    'black',
    'white',
    'mist',
    'red',
    'lilac',
    'orange',
    'gold',
    'lime',
    'sky',
  ],
  // Arcade's Soft light is the same color as its Light, so it isn't listed.
  neon: [
    'black',
    'ink',
    'white',
    'red',
    'purple',
    'gold',
    'turquoise',
    'lime',
    'lilac',
  ],
}

export const kitColors = (kit: { ground: Ground }): PaletteKey[] =>
  KIT_COLORS[kit.ground] ?? KIT_COLORS.dark

export const STARTER_ID = 'starter'

/** The built-in example kits: the starter (Midnight), Paper and Arcade. */
export const EXAMPLE_IDS = [STARTER_ID, 'example-paper', 'example-arcade']

export const isExample = (kit: { id: string }) => EXAMPLE_IDS.includes(kit.id)

const str = (v: unknown, d: string, max = 120) =>
  typeof v === 'string' ? v.slice(0, max) : d

const hex = (v: unknown, d: string) => {
  if (typeof v !== 'string') return d
  const s = v.trim().toLowerCase()
  return /^#[0-9a-f]{6}$/.test(s) ? s : d
}

const num = (v: unknown, d: number) =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(v, 1e5) : d

/** Photo and logo URLs: our own assets, site files or data URLs only. */
export const isSafeAssetUrl = (v: unknown): v is string =>
  typeof v === 'string' &&
  (v.startsWith('/') || v.startsWith('data:image/')) &&
  !v.startsWith('//') &&
  v.length < 8_000_000

function parseArt(v: unknown, d: LogoArt): LogoArt {
  if (!v || typeof v !== 'object') return d
  const a = v as Record<string, unknown>
  const path =
    typeof a.path === 'string' && a.path.length < 200_000 ? a.path : undefined
  const image = isSafeAssetUrl(a.image) ? a.image : undefined
  if (!path && !image) return d
  return {
    width: num(a.width, d.width),
    height: num(a.height, d.height),
    ...(image ? { image } : { path }),
  }
}

function parseFraming(v: unknown): Framing | undefined {
  if (!v || typeof v !== 'object') return undefined
  const f = v as Record<string, unknown>
  const keys = ['top', 'eyes', 'chin', 'cx', 'width'] as const
  if (!keys.every((k) => typeof f[k] === 'number' && Number.isFinite(f[k])))
    return undefined
  return Object.fromEntries(
    keys.map((k) => [k, Math.max(0, Math.min(1, f[k] as number))]),
  ) as unknown as Framing
}

function parsePeople(v: unknown): BrandPerson[] {
  if (!Array.isArray(v)) return []
  const out: BrandPerson[] = []
  for (const p of v.slice(0, 24)) {
    if (!p || typeof p !== 'object') continue
    const r = p as Record<string, unknown>
    if (typeof r.id !== 'string' || !isSafeAssetUrl(r.photo)) continue
    out.push({
      id: r.id.slice(0, 64),
      name: str(r.name, '', 60),
      role: str(r.role, '', 60),
      photo: r.photo,
      framing: parseFraming(r.framing),
    })
  }
  return out
}

/** Fills in and clamps every field, using `base` for anything missing. */
export function parseBrandKit(raw: unknown, base: BrandKit): BrandKit {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >
  const pal = (r.palette ?? {}) as Record<string, unknown>
  const names = (r.paletteNames ?? {}) as Record<string, unknown>
  const fonts = (r.fonts ?? {}) as Record<string, unknown>
  const logo = (r.logo ?? {}) as Record<string, unknown>
  const text = (r.text ?? {}) as Record<string, unknown>
  const font = (k: keyof BrandKit['fonts']) => {
    const id = fonts[k]
    return typeof id === 'string' && fontById(id) ? id : base.fonts[k]
  }
  const people = 'people' in r ? parsePeople(r.people) : base.people
  const hostId = 'hostId' in r ? r.hostId : base.hostId
  return {
    id: str(r.id, base.id, 64),
    name: str(r.name, base.name, 60).trim() || 'Untitled brand',
    palette: Object.fromEntries(
      PALETTE_KEYS.map((k) => [k, hex(pal[k], base.palette[k])]),
    ) as BrandKit['palette'],
    paletteNames: Object.fromEntries(
      PALETTE_KEYS.map((k) => [
        k,
        str(names[k], base.paletteNames[k], 40).trim() || base.paletteNames[k],
      ]),
    ) as BrandKit['paletteNames'],
    fonts: {
      display: font('display'),
      label: font('label'),
      sans: font('sans'),
      mono: font('mono'),
    },
    logo: {
      mark: parseArt(logo.mark, base.logo.mark),
      full: parseArt(logo.full, base.logo.full),
      wordmark: parseArt(logo.wordmark, base.logo.wordmark),
    },
    logoBlack: hex(r.logoBlack, base.logoBlack),
    ground: GROUNDS.includes(r.ground as Ground)
      ? (r.ground as Ground)
      : base.ground,
    text: Object.fromEntries(
      (Object.keys(base.text) as (keyof BrandText)[]).map((k) => [
        k,
        str(text[k], base.text[k], 120),
      ]),
    ) as unknown as BrandText,
    people,
    hostId:
      typeof hostId === 'string' && people.some((p) => p.id === hostId)
        ? hostId
        : null,
  }
}

/** Every asset URL a kit points at (for cleaning up unused uploads). */
export function assetUrls(kit: Pick<BrandKit, 'logo' | 'people'>) {
  return [
    kit.logo.mark.image,
    kit.logo.full.image,
    kit.logo.wordmark.image,
    ...kit.people.map((p) => p.photo),
  ].filter((u): u is string => typeof u === 'string')
}
