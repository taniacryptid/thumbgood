/**
 * Output formats for the livestream graphics.
 *
 * Every layout number is in the output's own pixels. Square and Wide were
 * measured from the reference artwork (1200×1200 and 1800×941); 16:9 is
 * derived from Wide. 4:5, 9:16, Social card and UI card are the gradient
 * generator's other sizes, with layouts scaled from Square and Wide. Cover
 * is a square podcast and playlist cover at the size Apple Podcasts and
 * Spotify recommend, with its own layout (see `CoverSpec`).
 */

import type { DesignKind } from './state'

export type FormatKey =
  | 'square'
  | 'cover'
  | 'portrait'
  | 'story'
  | 'wide'
  | 'stream'
  | 'og'
  | 'card'
  | 'thumb'

export interface TextSpec {
  /**
   * Where the text sits by default: "top" starts it under the logo, "bottom"
   * sits it on the bottom margin. The Text position setting can override it.
   */
  anchor: 'top' | 'bottom'
  /** Width of the text column when there are speakers. */
  width: number
  labelSize: number
  headlineSize: number
  headlineLines: number
  bodySize: number
  detailsSize: number
}

export interface SpeakerSpec {
  left: number
  right: number
  photoHeight: number
  /** Snap to fit: the largest face (eye line to chin) when there is room. */
  faceHeight: number
  /** Widest a photo may be, as a multiple of its slot, so neighbors can overlap. */
  widthFit: number
  tagSize: number
  /** Bottom edge of the name tags. */
  tagBottom: number
}

/**
 * The series cover layout, for podcast and playlist covers that are often
 * shown at only 100–200px: no speakers, body or date line, the show name as
 * the label and the episode topic as a very large headline, and an optional
 * episode number in the top corner away from the logo.
 */
export interface CoverSpec {
  /** Size of the episode number (the mono font). */
  episodeSize: number
}

/**
 * The video thumbnail layout: the gradient (with a large brand mark, a banner
 * or a portrait) behind a large speaker cut-out, a very large headline over the speaker's
 * shoulders, the label in an outlined box in one top corner and the logo in
 * the other. Drawn by `render-thumbnail.ts`.
 */
export interface ThumbnailSpec {
  /** Widest headline line: with the speaker in the middle, and beside them. */
  headlineWidth: { center: number; side: number }
}

/**
 * The layout of one size. Follows the gradient generator layout: an edge
 * margin of 8% of the short side, the logo in a corner, and a sans
 * headline under a mono label.
 */
export interface LayoutSpec {
  /** Edge margin on every side. */
  pad: number
  text: TextSpec
  speakers: SpeakerSpec
  /**
   * The landscape sizes only (Wide, 16:9 and Social card): the "Text on top"
   * layout, with the text across the top under the logo and the speakers in
   * a band below it, instead of side by side.
   */
  textOnTop?: { text: TextSpec; speakers: SpeakerSpec }
  /** Cover only: the series cover layout. */
  cover?: CoverSpec
  /** Video thumbnail only: its own layout (see `ThumbnailSpec`). */
  thumbnail?: ThumbnailSpec
}

export interface FormatSpec {
  key: FormatKey
  label: string
  usage: string
  w: number
  h: number
  layout: LayoutSpec
}

/** The layout a size uses, with the Text on top variant when it has one. */
export function layoutOf(f: FormatSpec, textOnTop: boolean): LayoutSpec {
  const top = textOnTop ? f.layout.textOnTop : undefined
  return top ? { ...f.layout, ...top } : f.layout
}

/** Whether a size is a series cover, with no speakers. */
export const isCover = (key: FormatKey) => Boolean(FORMATS[key].layout.cover)

/** Whether a size is a video thumbnail, with its own layout. */
export const isThumbnail = (key: FormatKey) =>
  Boolean(FORMATS[key].layout.thumbnail)

/** Whether a size has a Text on top variant. */
export const hasTextOnTop = (key: FormatKey) =>
  Boolean(FORMATS[key].layout.textOnTop)

export const FORMATS: Record<FormatKey, FormatSpec> = {
  square: {
    key: 'square',
    label: 'Square',
    usage: 'Social feeds',
    w: 1200,
    h: 1200,
    layout: {
      pad: 96,
      text: {
        anchor: 'top',
        width: 1008,
        labelSize: 30,
        headlineSize: 92,
        headlineLines: 3,
        bodySize: 33,
        detailsSize: 28,
      },
      speakers: {
        left: 40,
        right: 1160,
        photoHeight: 640,
        faceHeight: 220,
        widthFit: 1.12,
        tagSize: 38,
        tagBottom: 1144,
      },
    },
  },
  cover: {
    key: 'cover',
    label: 'Cover',
    usage: 'Podcast and playlist covers',
    w: 3000,
    h: 3000,
    layout: {
      pad: 240,
      text: {
        anchor: 'bottom',
        width: 2520,
        // A headline of about 13% of the height stays readable when the
        // cover is shown at 150px.
        labelSize: 96,
        headlineSize: 400,
        headlineLines: 3,
        bodySize: 84,
        detailsSize: 72,
      },
      // Covers have no speakers; this band is never used.
      speakers: {
        left: 100,
        right: 2900,
        photoHeight: 1600,
        faceHeight: 550,
        widthFit: 1.12,
        tagSize: 95,
        tagBottom: 2860,
      },
      cover: { episodeSize: 120 },
    },
  },
  portrait: {
    key: 'portrait',
    label: '4:5',
    usage: 'Portrait feed posts',
    w: 1080,
    h: 1350,
    layout: {
      pad: 86,
      text: {
        anchor: 'top',
        width: 908,
        labelSize: 27,
        headlineSize: 86,
        headlineLines: 3,
        bodySize: 30,
        detailsSize: 25,
      },
      speakers: {
        left: 36,
        right: 1044,
        photoHeight: 720,
        faceHeight: 230,
        widthFit: 1.12,
        tagSize: 34,
        tagBottom: 1300,
      },
    },
  },
  story: {
    key: 'story',
    label: '9:16',
    usage: 'Stories and vertical video',
    w: 1080,
    h: 1920,
    layout: {
      pad: 86,
      text: {
        anchor: 'top',
        width: 908,
        labelSize: 30,
        headlineSize: 100,
        headlineLines: 4,
        bodySize: 34,
        detailsSize: 28,
      },
      speakers: {
        left: 30,
        right: 1050,
        photoHeight: 1000,
        faceHeight: 270,
        widthFit: 1.12,
        tagSize: 38,
        tagBottom: 1770,
      },
    },
  },
  wide: {
    key: 'wide',
    label: 'Wide',
    usage: 'Event pages and link previews',
    w: 1800,
    h: 941,
    layout: {
      pad: 76,
      text: {
        anchor: 'bottom',
        width: 800,
        labelSize: 26,
        headlineSize: 94,
        headlineLines: 4,
        bodySize: 32,
        detailsSize: 26,
      },
      speakers: {
        left: 860,
        right: 1800,
        photoHeight: 800,
        faceHeight: 190,
        widthFit: 1.4,
        tagSize: 34,
        tagBottom: 893,
      },
      textOnTop: {
        text: {
          anchor: 'top',
          width: 1380,
          labelSize: 26,
          headlineSize: 84,
          headlineLines: 2,
          bodySize: 30,
          detailsSize: 26,
        },
        speakers: {
          left: 120,
          right: 1680,
          photoHeight: 560,
          faceHeight: 175,
          widthFit: 1.4,
          tagSize: 34,
          tagBottom: 893,
        },
      },
    },
  },
  stream: {
    key: 'stream',
    label: '16:9',
    usage: 'Stream holding slides and video',
    w: 1920,
    h: 1080,
    layout: {
      pad: 86,
      text: {
        anchor: 'bottom',
        width: 900,
        labelSize: 30,
        headlineSize: 106,
        headlineLines: 4,
        bodySize: 36,
        detailsSize: 30,
      },
      speakers: {
        left: 960,
        right: 1920,
        photoHeight: 920,
        faceHeight: 215,
        widthFit: 1.4,
        tagSize: 38,
        tagBottom: 1026,
      },
      textOnTop: {
        text: {
          anchor: 'top',
          width: 1480,
          labelSize: 30,
          headlineSize: 96,
          headlineLines: 2,
          bodySize: 34,
          detailsSize: 30,
        },
        speakers: {
          left: 130,
          right: 1790,
          photoHeight: 660,
          faceHeight: 205,
          widthFit: 1.4,
          tagSize: 38,
          tagBottom: 1026,
        },
      },
    },
  },
  og: {
    key: 'og',
    label: 'Social card',
    usage: 'Open Graph link previews',
    w: 1200,
    h: 630,
    layout: {
      pad: 50,
      text: {
        anchor: 'bottom',
        width: 536,
        labelSize: 18,
        headlineSize: 63,
        headlineLines: 4,
        bodySize: 22,
        detailsSize: 18,
      },
      speakers: {
        left: 573,
        right: 1200,
        photoHeight: 536,
        faceHeight: 127,
        widthFit: 1.4,
        tagSize: 23,
        tagBottom: 598,
      },
      textOnTop: {
        text: {
          anchor: 'top',
          width: 920,
          labelSize: 18,
          headlineSize: 56,
          headlineLines: 2,
          bodySize: 20,
          detailsSize: 18,
        },
        speakers: {
          left: 80,
          right: 1120,
          photoHeight: 380,
          faceHeight: 115,
          widthFit: 1.4,
          tagSize: 23,
          tagBottom: 598,
        },
      },
    },
  },
  card: {
    key: 'card',
    label: 'UI card',
    usage: 'Cards on your site and in apps',
    w: 424,
    h: 410,
    layout: {
      pad: 33,
      text: {
        anchor: 'top',
        width: 358,
        labelSize: 11,
        headlineSize: 32,
        headlineLines: 3,
        bodySize: 12,
        detailsSize: 10,
      },
      speakers: {
        left: 14,
        right: 410,
        photoHeight: 220,
        faceHeight: 75,
        widthFit: 1.12,
        tagSize: 13,
        tagBottom: 391,
      },
    },
  },
  thumb: {
    key: 'thumb',
    label: 'Video thumbnail',
    usage: 'YouTube and video thumbnails',
    w: 1280,
    h: 720,
    layout: {
      pad: 56,
      // Thumbnails are seen at 200–400px wide, so the headline is about 18%
      // of the height, two lines at most, and the label sits in a box.
      text: {
        anchor: 'bottom',
        width: 1160,
        labelSize: 38,
        headlineSize: 128,
        headlineLines: 2,
        bodySize: 28,
        detailsSize: 17,
      },
      // `faceHeight` is the face (eye line to chin) for one speaker.
      speakers: {
        left: 0,
        right: 1280,
        photoHeight: 640,
        faceHeight: 150,
        widthFit: 1.4,
        tagSize: 26,
        tagBottom: 690,
      },
      thumbnail: {
        headlineWidth: { center: 1100, side: 690 },
      },
    },
  },
}

export type RatioKey = '1:1' | '4:5' | '9:16' | '16:9' | '1.91:1'

export interface RatioGroup {
  key: RatioKey
  /** What the shape is for, shown next to the ratio. */
  name: string
  /** The nominal shape, for the picker's icon. */
  w: number
  h: number
  /** The sizes in this ratio, in the order they're offered. */
  formats: FormatKey[]
}

/**
 * Every size, grouped by aspect ratio, so the size picker and the sizes rail
 * stay organized as sizes are added. A size goes in the group closest to its
 * own shape: UI card (424×410) counts as 1:1, and Wide (1800×941) and Social
 * card (1200×630) are both 1.91:1. To add a size, add it to its group here.
 */
export const RATIOS: RatioGroup[] = [
  {
    key: '1:1',
    name: 'Square',
    w: 1,
    h: 1,
    formats: ['square', 'cover', 'card'],
  },
  { key: '4:5', name: 'Portrait', w: 4, h: 5, formats: ['portrait'] },
  { key: '9:16', name: 'Vertical', w: 9, h: 16, formats: ['story'] },
  {
    key: '16:9',
    name: 'Widescreen',
    w: 16,
    h: 9,
    formats: ['stream', 'thumb'],
  },
  {
    key: '1.91:1',
    name: 'Link preview',
    w: 1.91,
    h: 1,
    formats: ['wide', 'og'],
  },
]

/** Every size, in ratio order. */
export const FORMAT_ORDER: FormatKey[] = RATIOS.flatMap((r) => r.formats)

/** The ratio group a size belongs to. */
export const ratioOf = (key: FormatKey): RatioGroup =>
  RATIOS.find((r) => r.formats.includes(key)) ?? RATIOS[0]

/** Sizes with a layout of their own, offered only by their own kind. */
const ownLayout = (k: FormatKey) => isCover(k) || isThumbnail(k)

/**
 * The sizes each kind offers. Series covers and video thumbnails have their
 * own size; event promos and showcases share the rest. The size picker, the
 * sizes rail and Download all sizes only show these.
 */
export const KIND_FORMATS: Record<DesignKind, FormatKey[]> = {
  event: FORMAT_ORDER.filter((k) => !ownLayout(k)),
  showcase: FORMAT_ORDER.filter((k) => !ownLayout(k)),
  cover: FORMAT_ORDER.filter((k) => isCover(k)),
  thumbnail: FORMAT_ORDER.filter((k) => isThumbnail(k)),
}

/** The ratio groups for a kind, with only its sizes, leaving out empty ones. */
export const ratiosFor = (kind: DesignKind): RatioGroup[] =>
  RATIOS.map((r) => ({
    ...r,
    formats: r.formats.filter((k) => KIND_FORMATS[kind].includes(k)),
  })).filter((r) => r.formats.length > 0)
