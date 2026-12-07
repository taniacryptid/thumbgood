import { APP } from '@/app.config'
import type { PaletteColor } from './brand'
import type { FormatKey } from './formats'
import type { Framing, PixelBox } from './framing'
import {
  clampGradientIndex,
  DEFAULT_GRADIENT,
  matchPreset,
  presetSpec,
  sanitizeSpec,
  type GradientSpec,
} from './gradient'
import {
  LOGO_COLORS,
  LOGO_STYLES,
  type LogoColor,
  type LogoStyle,
} from './logo'
import { PALETTE, getBrand } from './brand'
import { findTeamMember, findTeamMemberByName } from './team'

/** Per-format nudges a user applies by dragging or zooming a speaker photo. */
export interface PhotoAdjust {
  x: number
  y: number
  scale: number
}

/** How far a name tag has been dragged from its spot under the speaker. */
export interface TagOffset {
  x: number
  y: number
}

export type PhotoMode = 'cutout' | 'original'

/** A prepared speaker photo. Canvases live only in this browser tab. */
export interface PhotoAsset {
  /** Uploaded image, downscaled. */
  source: HTMLCanvasElement
  /** Background removed and trimmed to the subject, once available. */
  cutout: HTMLCanvasElement | null
  /** The same cut-out at the source's full size, untrimmed, for touch-ups. */
  cutoutFull: HTMLCanvasElement | null
  /** Where `cutout` sits within `source`, in pixels. */
  cutoutBox: PixelBox | null
  /** Where the head sits, as fractions of `source`. Used by snap to fit. */
  framing: Framing
  /** True when `framing` was measured by hand (team photos), not estimated. */
  framingMeasured: boolean
  /** True when the upload already had a transparent background. */
  uploadedCutout: boolean
  /** Set when the photo came from the team photo library. */
  teamId?: string
  mode: PhotoMode
  status: 'ready' | 'removing' | 'error'
  error?: string
  /**
   * What the renderer draws, in color and in black and white. `framed` is
   * what circles and tiles draw: the same, but photos that keep their
   * background aren't faded at the edges.
   */
  display: {
    color: HTMLCanvasElement
    mono: HTMLCanvasElement
    framed: { color: HTMLCanvasElement; mono: HTMLCanvasElement }
  }
}

/**
 * Brightness, contrast and saturation for a speaker's photo, each from -100
 * to 100 with 0 leaving the photo as it is. Saved with the design, so a team
 * photo keeps its adjustments across reloads.
 */
export interface PhotoTone {
  brightness: number
  contrast: number
  saturation: number
}

export const defaultTone = (): PhotoTone => ({
  brightness: 0,
  contrast: 0,
  saturation: 0,
})

export const isDefaultTone = (t: PhotoTone) =>
  !t.brightness && !t.contrast && !t.saturation

function parseTone(v: unknown): PhotoTone {
  const t = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const one = (x: unknown) => Math.round(clamp(x, -100, 100, 0))
  return {
    brightness: one(t.brightness),
    contrast: one(t.contrast),
    saturation: one(t.saturation),
  }
}

export interface Speaker {
  id: string
  name: string
  role: string
  /** Team library photo to show, or null for an uploaded photo or none. */
  teamId: string | null
  flip: boolean
  /** Photo nudges, per size. */
  adjust: Record<FormatKey, PhotoAdjust>
  /**
   * Name tag offsets, per size. The tag follows the photo, and this moves it
   * relative to its usual spot under the face.
   */
  tag: Record<FormatKey, TagOffset>
  /**
   * Circles, Tiles and Spotlight guests: with no photo, export a question
   * mark in the frame, for a guest who hasn't been announced yet.
   */
  mystery: boolean
  /** Photo adjustments (see PhotoTone). */
  tone: PhotoTone
}

/** Text and logo color. Auto picks whichever has more contrast. */
export type TextTone = 'auto' | 'light' | 'dark'

/** Where the text sits. Auto is each size's own layout. */
export type TextPosition = 'auto' | 'top' | 'topcenter' | 'bottom' | 'center'

export const TEXT_POSITIONS: {
  value: TextPosition
  label: string
  hint: string
}[] = [
  { value: 'auto', label: 'Auto', hint: 'Each size’s own layout' },
  { value: 'top', label: 'Top left', hint: 'Under the logo' },
  {
    value: 'topcenter',
    label: 'Top center',
    hint: 'Centered across the top',
  },
  { value: 'bottom', label: 'Bottom left', hint: 'On the bottom margin' },
  { value: 'center', label: 'Center', hint: 'Centered in the text area' },
]

export type HeadlineWeight = 400 | 500 | 600

export const HEADLINE_WEIGHTS: { value: HeadlineWeight; label: string }[] = [
  { value: 400, label: 'Regular' },
  { value: 500, label: 'Medium' },
  { value: 600, label: 'SemiBold' },
]

/** Which corner the logo sits in. */
export type LogoPosition = 'tl' | 'tr' | 'bl' | 'br'

export const LOGO_POSITIONS: { value: LogoPosition; label: string }[] = [
  { value: 'tl', label: 'Top left' },
  { value: 'tr', label: 'Top right' },
  { value: 'bl', label: 'Bottom left' },
  { value: 'br', label: 'Bottom right' },
]

/**
 * How the landscape sizes (Wide, 16:9 and Social card) are laid out: the
 * text on the left and the speakers on the right, or the text across the top
 * with the speakers below it. The other sizes always have the text on top.
 */
export type WideLayout = 'side' | 'top'

export const WIDE_LAYOUTS: {
  value: WideLayout
  label: string
  hint: string
}[] = [
  {
    value: 'side',
    label: 'Side by side',
    hint: 'Text on the left, speakers on the right',
  },
  {
    value: 'top',
    label: 'Text on top',
    hint: 'Text across the top, speakers below it',
  },
]

/**
 * What the graphic is for. Each kind offers its own sizes and settings:
 * event promos and guest showcases have speakers, series covers don't,
 * and video thumbnails have their own layout.
 */
export type DesignKind = 'event' | 'showcase' | 'cover' | 'thumbnail'

export const DESIGN_KINDS: {
  value: DesignKind
  label: string
  hint: string
}[] = [
  {
    value: 'event',
    label: 'Event promo',
    hint: 'Livestreams, workshops and talks, with speaker cut-outs',
  },
  {
    value: 'showcase',
    label: 'Guest showcase',
    hint: 'Headshots in colored circles under a title box',
  },
  {
    value: 'cover',
    label: 'Series cover',
    hint: 'Podcast and playlist covers, without headshots',
  },
  {
    value: 'thumbnail',
    label: 'Video thumbnail',
    hint: 'YouTube thumbnails: a big headline over a speaker and your screen',
  },
]

/**
 * Video thumbnails: how the frame is set. Gradient shows a large brand mark
 * behind the speaker; Banner sets the headline across an Off-black band in
 * the gradient's colors; Portrait puts a large photo on one side and stacks
 * the headline on the other.
 */
export type ThumbLook = 'gradient' | 'banner' | 'portrait'

export const THUMB_LOOKS: { value: ThumbLook; label: string; hint: string }[] =
  [
    {
      value: 'gradient',
      label: 'Gradient',
      hint: 'The gradient fills the frame, with a large brand mark',
    },
    {
      value: 'banner',
      label: 'Banner',
      hint: 'The headline runs across an Off-black band, lettered in the gradient’s colors',
    },
    {
      value: 'portrait',
      label: 'Portrait',
      hint: 'A large photo on one side and the headline stacked on the other, each line filling the column',
    },
  ]

/** Video thumbnails: where the speaker stands. The headline takes the rest. */
export type ThumbSpeaker = 'left' | 'center' | 'right'

export const THUMB_SPEAKERS: { value: ThumbSpeaker; label: string }[] = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
]

/** How the speakers' photos are arranged. */
export type HeadshotStyle =
  'lineup' | 'group' | 'spotlight' | 'tiles' | 'circles'

export const HEADSHOT_STYLES: {
  value: HeadshotStyle
  label: string
  hint: string
}[] = [
  {
    value: 'lineup',
    label: 'Lineup',
    hint: 'Cut-outs side by side on the bottom edge',
  },
  {
    value: 'group',
    label: 'Group',
    hint: 'Cut-outs overlapping in a cluster, the middle in front',
  },
  {
    value: 'spotlight',
    label: 'Spotlight',
    hint: 'The first speaker large, the others in small circles',
  },
  {
    value: 'tiles',
    label: 'Tiles',
    hint: 'Rounded tiles in the gradient’s colors',
  },
  {
    value: 'circles',
    label: 'Circles',
    hint: 'Headshots in circles with a colored ring',
  },
]

/** Circles and Tiles: whether a style puts photos in frames. */
export const isFramed = (h: HeadshotStyle) => h === 'circles' || h === 'tiles'

/** The ring color for Circles: a palette color, or Auto from the gradient. */
export type RingColor = 'auto' | PaletteColor

/**
 * Headline typeface: always the poster display font. (Sans and mono used to
 * be options; saved designs that chose them open on the display font.)
 */
export type HeadlineFont = 'display'

export interface DesignState {
  /** What the graphic is for: an event promo, a showcase or a series cover. */
  kind: DesignKind
  /** The small label above the headline, or the headline when there's no subtitle. */
  title: string
  /** The headline. */
  subtitle: string
  /** Optional body text under the headline. */
  body: string
  details: string
  /** Cover only: the episode number, such as "EP 12". */
  episode: string
  speakers: Speaker[]
  blackAndWhite: boolean
  photosInFront: boolean
  /**
   * Snap to fit: size every speaker to the same face size, line their faces
   * up, and keep them clear of the text and logo. Photo nudges then apply on
   * top of the snapped spot. Off, photos use one fixed height.
   */
  snap: boolean
  /** The layout for Wide, 16:9 and Social card. */
  wideLayout: WideLayout
  /** How the speakers' photos are arranged. */
  headshots: HeadshotStyle
  /** Circles and Spotlight guests: the ring color. */
  ringColor: RingColor
  /** Circles: let cut-outs rise out of the top of their circle. */
  popOut: boolean
  /** Draw the text in a dark rounded box with a ring-colored edge. */
  titleBox: boolean
  /**
   * Set the headline in Poster red, as on an action poster. Where red
   * wouldn't reach 3:1 (on a red background), the headline keeps the text
   * color. Video thumbnails keep their white headline.
   */
  headlineRed: boolean
  titleScale: number
  subtitleScale: number
  /** The background gradient, a preset or an edited one. */
  gradientSpec: GradientSpec
  /** Text and logo color. */
  textTone: TextTone
  /** Which logo to draw. */
  logo2026: LogoStyle
  /** Which corner the logo sits in. */
  logoPosition: LogoPosition
  /** The logo's color: Auto (white or black), white, black or Poster red. */
  logoColor: LogoColor
  /** Logo height as a share of the short side (the mark's height). */
  logoSize: number
  /**
   * With Top center text, draw the logo beside the label (centered with it)
   * instead of in its corner. Without a label, the logo stays in its corner.
   */
  logoBesideLabel: boolean
  /** Where the text sits. */
  textPosition: TextPosition
  /** Headline font weight. */
  headlineWeight: HeadlineWeight
  /** Headline typeface. */
  headlineFont: HeadlineFont
  /** Strength of the soft panel behind the text, 0 for none. */
  backing: number
  /** Video thumbnails: what's behind the speaker. */
  thumbLook: ThumbLook
  /** Video thumbnails: where the speaker stands. */
  thumbSpeaker: ThumbSpeaker
  /** Video thumbnails: a sticker outline around cut-outs. */
  thumbOutline: boolean
  /** Video thumbnails: an outlined box around the series name. */
  thumbLabelBox: boolean
}

export const MAX_SPEAKERS = 4

export const defaultAdjust = (): Record<FormatKey, PhotoAdjust> => ({
  square: { x: 0, y: 0, scale: 1 },
  cover: { x: 0, y: 0, scale: 1 },
  portrait: { x: 0, y: 0, scale: 1 },
  story: { x: 0, y: 0, scale: 1 },
  wide: { x: 0, y: 0, scale: 1 },
  stream: { x: 0, y: 0, scale: 1 },
  og: { x: 0, y: 0, scale: 1 },
  card: { x: 0, y: 0, scale: 1 },
  thumb: { x: 0, y: 0, scale: 1 },
})

export const defaultTags = (): Record<FormatKey, TagOffset> => ({
  square: { x: 0, y: 0 },
  cover: { x: 0, y: 0 },
  portrait: { x: 0, y: 0 },
  story: { x: 0, y: 0 },
  wide: { x: 0, y: 0 },
  stream: { x: 0, y: 0 },
  og: { x: 0, y: 0 },
  card: { x: 0, y: 0 },
  thumb: { x: 0, y: 0 },
})

let idCounter = 0
export const newSpeakerId = () =>
  `sp-${Date.now().toString(36)}-${(idCounter++).toString(36)}`

export const createSpeaker = (
  name = '',
  role = '',
  teamId: string | null = null,
): Speaker => ({
  id: newSpeakerId(),
  name,
  role,
  teamId,
  flip: false,
  adjust: defaultAdjust(),
  tag: defaultTags(),
  mystery: false,
  tone: defaultTone(),
})

/** The speaker new designs start with: the kit's host, or a blank one. */
function firstSpeaker(): Speaker {
  const host = findTeamMember(getBrand().hostId)
  return {
    ...createSpeaker(host?.name || 'Your name'),
    id: 'sp-default-1',
    teamId: host?.id ?? null,
    role: host?.role ?? '',
  }
}

export const createDefaultDesign = (): DesignState => ({
  kind: 'event',
  title: getBrand().text.eventTitle,
  subtitle: getBrand().text.eventHeadline,
  body: '',
  details: '',
  episode: '',
  speakers: [firstSpeaker()],
  blackAndWhite: true,
  photosInFront: true,
  snap: true,
  wideLayout: 'side',
  headshots: 'lineup',
  ringColor: 'auto',
  popOut: false,
  titleBox: false,
  headlineRed: true,
  titleScale: 1,
  subtitleScale: 1,
  gradientSpec: presetSpec(DEFAULT_GRADIENT),
  textTone: 'auto',
  logo2026: 'full',
  logoPosition: 'tl',
  logoColor: 'auto',
  logoSize: 0.07,
  logoBesideLabel: false,
  textPosition: 'auto',
  headlineWeight: 600,
  headlineFont: 'display',
  backing: 0,
  thumbLook: 'gradient',
  thumbSpeaker: 'center',
  thumbOutline: true,
  thumbLabelBox: true,
})

/** Preset 3: flat midnight navy, under the showcase's red-ringed circles. */
export const SHOWCASE_GRADIENT = 2

/**
 * The default text for each kind, from the active brand kit, used when
 * switching from untouched text.
 */
export function kindText(
  kind: DesignKind,
): Pick<DesignState, 'title' | 'subtitle' | 'details'> {
  const t = getBrand().text
  return {
    event: { title: t.eventTitle, subtitle: t.eventHeadline, details: '' },
    showcase: {
      title: '',
      subtitle: t.showcaseHeadline,
      details: t.showcaseDetails,
    },
    cover: { title: t.coverTitle, subtitle: t.coverHeadline, details: '' },
    // Words in *asterisks* are highlighted in the thumbnail's accent color.
    thumbnail: {
      title: t.thumbnailTitle,
      subtitle: t.thumbnailHeadline,
      details: '',
    },
  }[kind]
}

/** The backing video thumbnails start with, behind the headline. */
export const THUMB_BACKING = 0.45

/** The headline without the thumbnail's *highlight* markers. */
export const plainText = (text: string) => text.replace(/\*+/g, '')

/**
 * The settings a kind starts from. Switching kinds applies these; anything
 * else in the design is kept. Leaving the showcase or the video thumbnail
 * puts their looks back to the event promo's.
 */
export function applyKind(d: DesignState, kind: DesignKind): DesignState {
  if (d.kind === kind) return d
  const untouched = DESIGN_KINDS.some(({ value: k }) => {
    const t = kindText(k)
    return (
      d.title === t.title &&
      d.subtitle === t.subtitle &&
      d.details === t.details
    )
  })
  const text = untouched ? kindText(kind) : {}
  // The default gradient swaps with the showcase's, keeping the loop. The
  // video thumbnail keeps the default, whose dark ground suits its white
  // headline.
  const swap = (g: GradientSpec, from: number, to: number) =>
    matchPreset(g) === from
      ? { gradientSpec: { ...presetSpec(to), loop: g.loop } }
      : {}
  let next: DesignState = { ...d, ...text, kind }
  if (d.kind === 'showcase') {
    next = {
      ...next,
      ...swap(next.gradientSpec, SHOWCASE_GRADIENT, DEFAULT_GRADIENT),
      headshots: 'lineup',
      titleBox: false,
      wideLayout: 'side',
      textPosition: 'auto',
      logo2026: next.logo2026 === 'tile' ? 'full' : next.logo2026,
      logoPosition: 'tl',
    }
  }
  if (d.kind === 'thumbnail') {
    next = {
      ...next,
      blackAndWhite: true,
      logoPosition: 'tl',
      backing: next.backing === THUMB_BACKING ? 0 : next.backing,
    }
  }
  if (kind === 'showcase') {
    next = {
      ...next,
      ...swap(next.gradientSpec, DEFAULT_GRADIENT, SHOWCASE_GRADIENT),
      headshots: 'circles',
      titleBox: true,
      wideLayout: 'top',
      textPosition: 'topcenter',
      logo2026: 'tile',
      logoPosition: 'tr',
      blackAndWhite: false,
    }
  }
  if (kind === 'thumbnail') {
    // Color photos, the logo opposite the series name, and some backing
    // behind the headline.
    next = {
      ...next,
      blackAndWhite: false,
      logoPosition: 'tr',
      logo2026: next.logo2026 === 'tile' ? 'full' : next.logo2026,
      backing: next.backing === 0 ? THUMB_BACKING : next.backing,
    }
  }
  return next
}

const STORAGE_KEY = `${APP.storagePrefix}:v1`

/** Saves everything except photos, which stay in memory for privacy and size. */
export function saveDesign(state: DesignState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage can be full or disabled; the editor keeps working without it.
  }
}

export function loadDesign(): DesignState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? parseDesign(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

const clamp = (v: unknown, lo: number, hi: number, d: number) =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.max(lo, Math.min(hi, v))
    : d

/** Saved name tag offsets, keeping only finite numbers within reach. */
function parseTags(value: unknown): Record<FormatKey, TagOffset> {
  const out = defaultTags()
  if (!value || typeof value !== 'object') return out
  for (const key of Object.keys(out) as FormatKey[]) {
    const v = (value as Record<string, Partial<TagOffset> | undefined>)[key]
    if (!v || typeof v !== 'object') continue
    out[key] = {
      x: clamp(v.x, -4000, 4000, 0),
      y: clamp(v.y, -4000, 4000, 0),
    }
  }
  return out
}

const oneOf = <T>(v: unknown, values: readonly { value: T }[], d: T): T =>
  values.some((x) => x.value === v) ? (v as T) : d

/** Settings from earlier versions that are read once and then dropped. */
interface LegacyDesign {
  /** The brand version, from when there was also a classic brand. */
  version?: unknown
  /** Classic brand settings. */
  theme?: unknown
  logo?: unknown
  classicLayout?: unknown
  showBadge?: unknown
  /** A gradient preset number with a global grain multiplier. */
  gradient?: unknown
  grain?: unknown
  /** The thumbnail's Screen look, which is gone: its card and lines. */
  thumbCard?: unknown
  thumbCardText?: unknown
}

const LEGACY_KEYS: (keyof LegacyDesign)[] = [
  'version',
  'theme',
  'logo',
  'classicLayout',
  'showBadge',
  'gradient',
  'grain',
  'thumbCard',
  'thumbCardText',
]

type LegacySpeaker = Partial<Speaker> & {
  /** Nudges and tag offsets saved while there were two brands. */
  adjust2026?: Partial<Record<FormatKey, PhotoAdjust>>
  tag2026?: unknown
}

/**
 * A full design from saved or imported settings, filling in anything missing
 * or invalid with the defaults. Returns null when `value` isn't an object.
 */
export function parseDesign(value: unknown): DesignState | null {
  if (!value || typeof value !== 'object') return null
  try {
    const parsed = value as Partial<DesignState> & LegacyDesign
    const base = createDefaultDesign()
    // Nudges saved before snap to fit existed were made against the old fixed
    // photo size, so they would throw snapped photos off. Start those fresh.
    const fromBeforeSnap = typeof parsed.snap !== 'boolean'
    const speakers = Array.isArray(parsed.speakers)
      ? (parsed.speakers as LegacySpeaker[]).slice(0, MAX_SPEAKERS).map((s) => {
          // Designs saved while there were two brands kept the classic
          // brand's nudges in `adjust` and this layout's in `adjust2026`.
          const adjust = 'adjust2026' in s ? s.adjust2026 : s.adjust
          const tag = 'tag2026' in s ? s.tag2026 : s.tag
          const sp: LegacySpeaker = { ...s }
          delete sp.adjust2026
          delete sp.tag2026
          return {
            ...createSpeaker(),
            ...sp,
            id: typeof s.id === 'string' ? s.id : newSpeakerId(),
            // Designs saved before the team library existed have no teamId.
            // Match them to a team member by name so their photo comes back.
            teamId:
              'teamId' in s
                ? (findTeamMember(s.teamId)?.id ?? null)
                : (findTeamMemberByName(s.name)?.id ?? null),
            adjust: fromBeforeSnap
              ? defaultAdjust()
              : { ...defaultAdjust(), ...(adjust ?? {}) },
            tag: parseTags(tag),
            mystery: s.mystery === true,
            tone: parseTone(s.tone),
          }
        })
      : base.speakers
    const { gradient: presetIndex, grain } = parsed
    const rest: Partial<DesignState> & LegacyDesign = { ...parsed }
    for (const key of LEGACY_KEYS) delete rest[key]
    // Earlier versions stored the gradient as a preset number with a grain
    // multiplier.
    const gradientSpec =
      sanitizeSpec(
        rest.gradientSpec,
        presetSpec(clampGradientIndex(presetIndex)),
      ) ??
      (() => {
        const g = presetSpec(clampGradientIndex(presetIndex))
        g.grain = clamp(g.grain * clamp(grain, 0, 1, 0.5) * 2, 0, 0.5, g.grain)
        return g
      })()
    return {
      ...base,
      ...rest,
      snap: fromBeforeSnap ? true : (rest.snap as boolean),
      kind: oneOf(rest.kind, DESIGN_KINDS, base.kind),
      wideLayout: oneOf(rest.wideLayout, WIDE_LAYOUTS, base.wideLayout),
      headshots: oneOf(rest.headshots, HEADSHOT_STYLES, base.headshots),
      ringColor:
        typeof rest.ringColor === 'string' &&
        (rest.ringColor === 'auto' || rest.ringColor in PALETTE)
          ? rest.ringColor
          : base.ringColor,
      popOut: typeof rest.popOut === 'boolean' ? rest.popOut : base.popOut,
      titleBox:
        typeof rest.titleBox === 'boolean' ? rest.titleBox : base.titleBox,
      headlineRed:
        typeof rest.headlineRed === 'boolean'
          ? rest.headlineRed
          : base.headlineRed,
      headlineFont: 'display',
      gradientSpec,
      title: typeof rest.title === 'string' ? rest.title : base.title,
      subtitle:
        typeof rest.subtitle === 'string' ? rest.subtitle : base.subtitle,
      body: typeof rest.body === 'string' ? rest.body : base.body,
      details: typeof rest.details === 'string' ? rest.details : base.details,
      episode:
        typeof rest.episode === 'string'
          ? rest.episode.slice(0, 16)
          : base.episode,
      logoPosition: oneOf(rest.logoPosition, LOGO_POSITIONS, base.logoPosition),
      logoColor: oneOf(rest.logoColor, LOGO_COLORS, base.logoColor),
      logoSize: clamp(rest.logoSize, 0.03, 0.2, base.logoSize),
      logoBesideLabel:
        typeof rest.logoBesideLabel === 'boolean'
          ? rest.logoBesideLabel
          : base.logoBesideLabel,
      textPosition: oneOf(rest.textPosition, TEXT_POSITIONS, base.textPosition),
      headlineWeight: oneOf(
        rest.headlineWeight,
        HEADLINE_WEIGHTS,
        base.headlineWeight,
      ),
      backing: clamp(rest.backing, 0, 0.9, base.backing),
      thumbLook: oneOf(rest.thumbLook, THUMB_LOOKS, base.thumbLook),
      thumbSpeaker: oneOf(rest.thumbSpeaker, THUMB_SPEAKERS, base.thumbSpeaker),
      thumbOutline:
        typeof rest.thumbOutline === 'boolean'
          ? rest.thumbOutline
          : base.thumbOutline,
      thumbLabelBox:
        typeof rest.thumbLabelBox === 'boolean'
          ? rest.thumbLabelBox
          : base.thumbLabelBox,
      textTone: ['auto', 'light', 'dark'].includes(rest.textTone as string)
        ? (rest.textTone as TextTone)
        : base.textTone,
      logo2026: LOGO_STYLES.some((l) => l.value === rest.logo2026)
        ? (rest.logo2026 as LogoStyle)
        : base.logo2026,
      speakers,
    }
  } catch {
    return null
  }
}

export function clearSavedDesign() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage errors.
  }
}
