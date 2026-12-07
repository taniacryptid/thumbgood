/**
 * The 2026 brand layout: a brand gradient background, the 2026 logo in a
 * corner, a sans headline under a mono label, and
 * speaker cut-outs with Off-black name tags. Typography, spacing, the text
 * and logo options, the backing and the contrast check follow the
 * gradient generator it was modeled on.
 */

import { PALETTE, TEXT_DARK, TEXT_LIGHT, contrast } from './brand'
import {
  CAP,
  DISPLAY_WEIGHT,
  FONT_DISPLAY,
  FONT_LABEL,
  FONT_MONO,
  FONT_SANS,
  LABEL_WEIGHT,
  drawSpeakerPhotos,
  placeSpeakers,
  placeTag,
  roundRect,
  setLetterSpacing,
  wrapLines,
  type Box,
  type Drawn,
  type RenderOptions,
  type SpeakerHit,
  type SpeakerPlacement,
} from './draw'
import {
  FORMATS,
  layoutOf,
  type FormatKey,
  type FormatSpec,
  type LayoutSpec,
} from './formats'
import {
  areaContrast,
  areaContrastHex,
  getGradientCanvas,
  pickTone,
  toneScores,
  type Scrim,
  type Tone,
  type ToneArea,
} from './gradient'
import {
  LOGO_HEX,
  drawLogoPiece,
  logoAspect,
  logoHex,
  type LogoStyle,
} from './logo'
import { plainText, type DesignState, type LogoPosition } from './state'

/** The layout for this size, with the Text on top variant when chosen. */
const layout = (f: FormatSpec, s: DesignState): LayoutSpec =>
  layoutOf(f, s.wideLayout === 'top')

/**
 * The design as one size shows it. The series cover leaves out the speakers,
 * the body and the date line, so the headline can be as large as possible.
 */
const forSize = (f: FormatSpec, s: DesignState): DesignState =>
  f.layout.cover
    ? { ...s, speakers: [], body: '', details: '', titleBox: false }
    : s

/**
 * The ring color for Circles: the chosen palette color, or with Auto the
 * most colorful gradient color that stands out against the dark circles.
 */
export function ringColorOf(s: DesignState): string {
  if (s.ringColor !== 'auto') return PALETTE[s.ringColor]
  const chroma = (hex: string) => {
    const n = parseInt(hex.slice(1), 16)
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    return Math.max(...c) - Math.min(...c)
  }
  const bright = s.gradientSpec.colors.filter(
    (c) => contrast(c, PALETTE.black) >= 3,
  )
  return bright.length
    ? bright.reduce((a, b) => (chroma(b) > chroma(a) ? b : a))
    : PALETTE.turquoise
}

/** Tiles: the gradient's colors that show up against dark artwork. */
function tileColorsOf(s: DesignState, ring: string): string[] {
  const out = [...new Set(s.gradientSpec.colors)].filter(
    (c) => contrast(c, PALETTE.black) >= 2.2,
  )
  return out.length ? out : [ring]
}

export type TextKey = 'label' | 'headline' | 'body' | 'details'

interface Block {
  key: TextKey
  lines: string[]
  size: number
  font: string
  spacing: number
  lineHeight: number
  baselines: number[]
  widths: number[]
  need: number
  /** Center x for this block, when it isn't the text's own x. */
  x?: number
}

interface BlockStyle {
  font: (size: number) => string
  /** Letter spacing in px for a given size. */
  spacing: (size: number) => number
  /** Line height as a multiple of the size. */
  line: number
  /** WCAG contrast the text needs: 3 for large text, 4.5 for small text. */
  need: number
}

const LABEL: BlockStyle = {
  font: (s) => `${LABEL_WEIGHT} ${s}px ${FONT_LABEL}`,
  spacing: (s) => s * 0.02,
  line: 1.3,
  need: 4.5,
}
const DISPLAY: BlockStyle = {
  font: (s) => `${DISPLAY_WEIGHT} ${s}px ${FONT_DISPLAY}`,
  spacing: (s) => -s * 0.01,
  line: 1,
  need: 3,
}
const BODY: BlockStyle = {
  font: (s) => `400 ${s}px ${FONT_SANS}`,
  spacing: () => 0,
  line: 1.32,
  need: 4.5,
}
const DETAILS: BlockStyle = {
  font: (s) => `500 ${s}px ${FONT_MONO}`,
  spacing: (s) => s * 0.08,
  line: 1.35,
  need: 4.5,
}

/** Wraps to at most `maxLines`, shrinking until every line fits `maxW`. */
function fitBlock(
  ctx: CanvasRenderingContext2D,
  key: TextKey,
  text: string,
  style: BlockStyle,
  size: number,
  maxW: number,
  maxLines: number,
  minSize: number,
): Block {
  let s = size
  for (;;) {
    ctx.font = style.font(s)
    setLetterSpacing(ctx, style.spacing(s))
    const lines = wrapLines(ctx, text, maxW)
    const widths = lines.map((l) => ctx.measureText(l).width)
    const widest = Math.max(0, ...widths)
    if ((lines.length <= maxLines && widest <= maxW) || s <= minSize) {
      setLetterSpacing(ctx, 0)
      return {
        key,
        lines,
        size: s,
        font: style.font(s),
        spacing: style.spacing(s),
        lineHeight: s * style.line,
        baselines: [],
        widths,
        need: style.need,
      }
    }
    s = Math.max(minSize, s * 0.95)
  }
}

export interface LogoBox {
  style: 'full' | 'mark' | 'wordmark' | 'tile'
  pos: LogoPosition
  x: number
  y: number
  w: number
  h: number
}

function layoutLogo(f: FormatSpec, s: DesignState): LogoBox | null {
  if (s.logo2026 === 'none') return null
  const L = layout(f, s)
  // The logo size is the logo's height as a share of the short side.
  const markH = s.logoSize * Math.min(f.w, f.h)
  const style = s.logo2026
  const { w, h } = logoBoxSize(style, markH, 1.6)
  const pos = s.logoPosition
  return {
    style,
    pos,
    x: pos[1] === 'l' ? L.pad : f.w - L.pad - w,
    y: pos[0] === 't' ? L.pad : f.h - L.pad - h,
    w,
    h,
  }
}

const logoRect = (l: LogoBox): Box => [l.x, l.y, l.x + l.w, l.y + l.h]

/** The cover's episode number, in the top corner away from the logo. */
interface EpisodeLayout {
  text: string
  x: number
  baseline: number
  align: 'left' | 'right'
  font: string
  spacing: number
  /** Longest the number may be drawn, trailing letter gap included. */
  maxW: number
  box: Box
}

function layoutEpisode(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  s: DesignState,
  logo: LogoBox | null,
): EpisodeLayout | null {
  const C = f.layout.cover
  const text = s.episode.trim().toUpperCase()
  if (!C || !text) return null
  const { pad } = f.layout
  const size = C.episodeSize
  const font = LABEL.font(size)
  const spacing = LABEL.spacing(size)
  ctx.font = font
  setLetterSpacing(ctx, spacing)
  // Letter spacing adds a trailing gap after the last letter; leave it out.
  const w = Math.min(ctx.measureText(text).width - spacing, f.w * 0.4)
  setLetterSpacing(ctx, 0)
  // Opposite the logo when it's on top, so the two share the top row.
  const left = logo?.pos === 'tr'
  const capH = size * CAP
  const capTop =
    logo && logo.pos[0] === 't' ? logo.y + (logo.h - capH) / 2 : pad
  const x = left ? pad : f.w - pad
  const x0 = left ? x : x - w
  return {
    text,
    x,
    baseline: capTop + capH,
    align: left ? 'left' : 'right',
    font,
    spacing,
    maxW: w + spacing,
    box: [x0, capTop, x0 + w, capTop + capH + size * 0.22],
  }
}

function drawEpisode(
  ctx: CanvasRenderingContext2D,
  e: EpisodeLayout,
  color: string,
) {
  ctx.fillStyle = color
  ctx.font = e.font
  ctx.textBaseline = 'alphabetic'
  setLetterSpacing(ctx, e.spacing)
  // Right-aligned text would end in the trailing letter gap; shift it out.
  if (e.align === 'right') {
    ctx.textAlign = 'right'
    ctx.fillText(e.text, e.x + e.spacing, e.baseline, e.maxW)
  } else {
    ctx.textAlign = 'left'
    ctx.fillText(e.text, e.x, e.baseline, e.maxW)
  }
  setLetterSpacing(ctx, 0)
}

/**
 * The label: the title above the headline. With no subtitle, the title is the
 * headline and there is no label.
 */
export const labelOf = (s: DesignState) =>
  plainText(s.subtitle).trim()
    ? plainText(s.title)
        .trim()
        .replace(/[\s:–—-]+$/, '')
    : ''

/** Whether the logo sits beside the label, centered with it, this time. */
export const logoBesideLabel = (s: DesignState) =>
  s.logoBesideLabel &&
  s.logo2026 !== 'none' &&
  s.textPosition === 'topcenter' &&
  labelOf(s) !== ''

interface TextLayout {
  blocks: Block[]
  x: number
  align: 'left' | 'center'
  /** Each block's area, for the text color and the contrast check. */
  areas: { key: TextKey; box: Box; need: number }[]
  /** The title box drawn behind the text, when it's on. */
  box: Box | null
  /** The logo, moved beside the label, when it sits there. */
  logo: LogoBox | null
}

function layoutText(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  s: DesignState,
  logo: LogoBox | null,
  episode: EpisodeLayout | null,
  /** The logo to set beside the label, in a row centered with it. */
  besideLabel: LogoBox | null = null,
): TextLayout | null {
  const L = layout(f, s)
  const T = L.text
  // The thumbnail's *highlight* markers aren't shown in the other layouts.
  const title = plainText(s.title).trim()
  const subtitle = plainText(s.subtitle).trim()
  const body = s.body.trim()
  const details = s.details.trim()

  // The title is the series label above the headline. With no subtitle, the
  // title becomes the headline.
  const labelText = labelOf(s)
  const headText = subtitle || title
  const headScale = subtitle ? s.subtitleScale : s.titleScale

  // The title box: the text sits inside a rounded box, inset from its edges.
  const inset = s.titleBox
    ? { x: T.headlineSize * 0.6, y: T.headlineSize * 0.5 }
    : { x: 0, y: 0 }
  const colOuter = s.speakers.length ? T.width : f.w - 2 * L.pad
  const colW = colOuter - inset.x * 2
  const blocks: { block: Block; gapBefore: number; pad?: number }[] = []
  const headSize = T.headlineSize * headScale

  // The logo beside the label shares its row, so the label gets less width.
  const row = labelText ? besideLabel : null
  const rowGap = row
    ? Math.max(T.labelSize * s.titleScale * 0.9, row.h * 0.35)
    : 0
  if (labelText) {
    const b = fitBlock(
      ctx,
      'label',
      labelText.toUpperCase(),
      LABEL,
      T.labelSize * s.titleScale,
      row ? Math.max(colW * 0.3, colW - row.w - rowGap) : colW,
      2,
      T.labelSize * 0.6,
    )
    // A logo taller than the label makes the row taller, around the label.
    const labelH = b.size * CAP + (b.lines.length - 1) * b.lineHeight
    const pad = row ? Math.max(0, row.h - labelH) / 2 : 0
    blocks.push({ block: b, gapBefore: 0, pad })
  }
  if (headText) {
    const b = fitBlock(
      ctx,
      'headline',
      headText,
      DISPLAY,
      headSize,
      colW,
      T.headlineLines,
      headSize * 0.5,
    )
    blocks.push({ block: b, gapBefore: blocks.length ? b.size * 0.42 : 0 })
  }
  if (body) {
    // Body text stays at a comfortable measure, as in the generator.
    const b = fitBlock(
      ctx,
      'body',
      body,
      BODY,
      T.bodySize,
      Math.min(colW, T.bodySize * 24),
      4,
      T.bodySize * 0.7,
    )
    blocks.push({
      block: b,
      gapBefore: blocks.length ? headSize * 0.15 + b.size * 1.42 : 0,
    })
  }
  if (details) {
    const b = fitBlock(
      ctx,
      'details',
      details.toUpperCase(),
      DETAILS,
      T.detailsSize,
      colW,
      2,
      T.detailsSize * 0.7,
    )
    blocks.push({
      block: b,
      gapBefore: blocks.length ? Math.max(b.size * 1.4, headSize * 0.42) : 0,
    })
  }
  if (!blocks.length) return null

  const pos = s.textPosition === 'auto' ? T.anchor : s.textPosition
  const anchor = pos === 'topcenter' ? 'top' : pos
  const align = pos === 'center' || pos === 'topcenter' ? 'center' : 'left'
  // Top center centers on the canvas when the speakers are below the text.
  const beside = s.speakers.length > 0 && L.speakers.left > f.w * 0.3
  const colX = pos === 'topcenter' && !beside ? (f.w - colOuter) / 2 : L.pad
  const x = align === 'center' ? colX + colOuter / 2 : colX + inset.x

  // Height from the first cap top to the last baseline.
  const height = blocks.reduce(
    (sum, { block: b, gapBefore, pad = 0 }) =>
      sum +
      gapBefore +
      pad * 2 +
      b.size * CAP +
      (b.lines.length - 1) * b.lineHeight,
    0,
  )
  // The logo only pushes the text when it sits over the text column.
  const inColumn = logo && logo.x < colX + colOuter && logo.x + logo.w > colX
  // The cover's episode number sits in the top row too.
  const above = [
    inColumn && logo.pos[0] === 't' ? logo.y + logo.h : null,
    episode ? episode.box[3] : null,
  ].filter((v): v is number => v !== null)
  const logoAbove = above.length ? Math.max(...above) : null
  const logoBelow = inColumn && logo.pos[0] === 'b' ? logo.y : null
  const bottom = logoBelow !== null ? logoBelow - L.pad * 0.8 : f.h - L.pad
  let top: number
  if (anchor === 'top') {
    top = (logoAbove !== null ? logoAbove + L.pad * 0.8 : L.pad) + inset.y
  } else {
    top = anchor === 'bottom' ? bottom - inset.y - height : (f.h - height) / 2
    if (anchor === 'center') top = Math.min(top, bottom - inset.y - height)
    // Keep clear of the logo when a long headline grows upward.
    if (logoAbove !== null) {
      top = Math.max(top, logoAbove + L.pad * 0.6 + inset.y)
    }
  }

  let y = top
  for (const { block: b, gapBefore, pad = 0 } of blocks) {
    y += gapBefore + pad + b.size * CAP
    b.lines.forEach((_, i) => {
      if (i) y += b.lineHeight
      b.baselines.push(y)
    })
    y += pad
  }

  // The logo and the label, side by side, centered together.
  let placed: LogoBox | null = null
  if (row) {
    const b = blocks[0].block
    const labelW = Math.max(...b.widths)
    const capTop = b.baselines[0] - b.size * CAP
    const labelH = b.baselines[b.baselines.length - 1] - capTop
    const rowW = row.w + rowGap + labelW
    const x0 = align === 'center' ? x - rowW / 2 : x
    placed = { ...row, x: x0, y: capTop + labelH / 2 - row.h / 2 }
    b.x = x0 + row.w + rowGap + (align === 'center' ? labelW / 2 : 0)
  }

  const areas = blocks.map(({ block: b }) => {
    const w = Math.max(...b.widths)
    const bx = b.x ?? x
    const x0 = align === 'center' ? bx - w / 2 : bx
    return {
      key: b.key,
      box: [
        x0,
        b.baselines[0] - b.size * CAP,
        x0 + w,
        b.baselines[b.baselines.length - 1] + b.size * 0.22,
      ] as Box,
      need: b.need,
    }
  })
  let box: Box | null = null
  if (s.titleBox) {
    const xs = areas.flatMap((a) => [a.box[0], a.box[2]])
    if (placed) xs.push(placed.x, placed.x + placed.w)
    let x0 = Math.min(...xs) - inset.x
    let x1 = Math.max(...xs) + inset.x
    // A short title still gets a box of some width.
    const minW = Math.min(colOuter, T.headlineSize * 6)
    if (x1 - x0 < minW) {
      const grow = (minW - (x1 - x0)) / 2
      if (align === 'center') {
        x0 -= grow
        x1 += grow
      } else x1 += grow * 2
    }
    box = [
      x0,
      Math.min(areas[0].box[1], placed ? placed.y : Infinity) - inset.y,
      x1,
      areas[areas.length - 1].box[3] + inset.y * 0.85,
    ]
  }
  return {
    blocks: blocks.map((b) => b.block),
    x,
    align,
    areas,
    box,
    logo: placed,
  }
}

/** The text and logo layout, their colors, and the backing, for one size. */
interface Plan {
  logo: LogoBox | null
  text: TextLayout | null
  episode: EpisodeLayout | null
  textTone: Tone
  logoTone: Tone
  /** The logo's #rrggbb color: the chosen one, or white or black for Auto. */
  logoColor: string
  scrim: Scrim | null
  /** The logo sits beside the label and shares the text's color. */
  logoBeside: boolean
  /** Poster red when the headline is red and red reads there, else null. */
  headlineColor: string | null
}

const frac = (f: FormatSpec, b: Box): ToneArea['box'] => [
  b[0] / f.w,
  b[1] / f.h,
  b[2] / f.w,
  b[3] / f.h,
]

/**
 * `toneT` is the frame the text color is chosen for, so the color stays put
 * while the gradient animates.
 */
function plan(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  s: DesignState,
  toneT: number,
): Plan {
  const corner = layoutLogo(f, s)
  // Beside the label, the logo neither pushes the text nor takes a corner.
  const beside = corner && logoBesideLabel(s) ? corner : null
  const episode = layoutEpisode(ctx, f, s, beside ? null : corner)
  const text = layoutText(ctx, f, s, beside ? null : corner, episode, beside)
  const logo = text?.logo ?? (beside ? null : corner)
  const logoBeside = !!text?.logo
  const g = s.gradientSpec
  const aspect = f.w / f.h
  let textTone: Tone
  let logoTone: Tone
  if (logoBeside && logo) {
    // The logo and label read as one lockup, so they share a color: on the
    // title box its text color, otherwise the one that suits both.
    if (text?.box) textTone = s.textTone === 'dark' ? 'dark' : 'light'
    else if (s.textTone === 'auto') {
      const areas = [
        ...(text?.areas ?? []),
        ...(logo.style === 'tile' || s.logoColor !== 'auto'
          ? []
          : [{ box: logoRect(logo), need: 3 }]),
      ]
      textTone = pickTone(
        g,
        aspect,
        areas.map((a) => ({ box: frac(f, a.box), need: a.need })),
        toneT,
      )
    } else textTone = s.textTone
    logoTone = textTone
  } else if (text?.box) {
    // Text in the title box is light on the dark box, or dark on a white
    // box when Off-black is chosen.
    textTone = s.textTone === 'dark' ? 'dark' : 'light'
    logoTone =
      logo && s.textTone === 'auto'
        ? pickTone(
            g,
            aspect,
            [{ box: frac(f, logoRect(logo)), need: 3 }],
            toneT,
          )
        : textTone
  } else if (s.textTone === 'auto') {
    // The episode number shares the text color.
    const areas = [
      ...(text?.areas ?? []),
      ...(episode ? [{ box: episode.box, need: LABEL.need }] : []),
    ]
    textTone = areas.length
      ? pickTone(
          g,
          aspect,
          areas.map((a) => ({ box: frac(f, a.box), need: a.need })),
          toneT,
        )
      : 'light'
    // The logo is judged in its own corner.
    logoTone = logo
      ? pickTone(g, aspect, [{ box: frac(f, logoRect(logo)), need: 3 }], toneT)
      : textTone
  } else {
    textTone = logoTone = s.textTone
  }

  let scrim: Scrim | null = null
  // The title box is its own backing.
  if (s.backing > 0 && text && !text.box) {
    const m = Math.min(f.w, f.h)
    const pad = 0.05 * m
    const boxes = text.areas.map((a) => a.box)
    if (logoBeside && logo) boxes.push(logoRect(logo))
    scrim = {
      rect: frac(f, [
        Math.min(...boxes.map((b) => b[0])) - pad,
        Math.min(...boxes.map((b) => b[1])) - pad,
        Math.max(...boxes.map((b) => b[2])) + pad,
        Math.max(...boxes.map((b) => b[3])) + pad,
      ]),
      color: textTone === 'light' ? PALETTE.black : PALETTE.white,
      a: s.backing,
    }
  }
  const headlineColor = redHeadline(f, s, text, textTone, scrim, toneT)
  return {
    logo,
    text,
    episode,
    textTone,
    logoTone,
    logoColor: logoHex(s.logoColor, logoTone),
    scrim,
    logoBeside,
    headlineColor,
  }
}

/**
 * The headline in Poster red, as on an action poster, when it's turned on
 * and red reaches 3:1 there (on the title box, or over the background and
 * backing). Otherwise null, and the headline keeps the text color.
 */
function redHeadline(
  f: FormatSpec,
  s: DesignState,
  text: TextLayout | null,
  tone: Tone,
  scrim: Scrim | null,
  toneT: number,
): string | null {
  const area = s.headlineRed
    ? text?.areas.find((a) => a.key === 'headline')
    : undefined
  if (!text || !area) return null
  const red = PALETTE.red
  const ratio = text.box
    ? Math.min(...boxColors(tone).fill.map((c) => contrast(c, red)))
    : areaContrastHex(
        s.gradientSpec,
        f.w / f.h,
        frac(f, area.box),
        red,
        scrim,
        toneT,
      )
  return ratio >= 3 ? red : null
}

/** The logo and text layout for one size, for tests. */
export const layoutFor = (
  ctx: CanvasRenderingContext2D,
  key: FormatKey,
  design: DesignState,
) => plan(ctx, FORMATS[key], forSize(FORMATS[key], design), 0)

export interface ContrastItem {
  key: TextKey | 'episode' | 'logo'
  /** The contrast 90% of the area reaches in the frame shown. */
  ratio: number
  /** The same, through the whole animation loop, as the video plays it. */
  loopRatio: number
  /** Large text and the logo need 3:1 for AA; smaller text needs 4.5:1. */
  large: boolean
}

export interface ContrastReport {
  /** The text color, or null when there is no text. */
  textTone: Tone | null
  /** The logo color, or null when there is no logo. */
  logoTone: Tone | null
  /** The logo's #rrggbb color, or null when there is no logo. */
  logoColor: string | null
  /** The logo's color is picked automatically (white or black). */
  logoAuto: boolean
  auto: boolean
  items: ContrastItem[]
  /** Auto only: neither color reaches AA for the text or the logo. */
  noneOk: boolean
  /** True when the headline is set in Poster red. */
  headlineRed: boolean
  /** False when the gradient doesn't move, so the loop matches the still. */
  moves: boolean
}

let measureCtx: CanvasRenderingContext2D | null = null

/**
 * The gradient generator's contrast check for one size: the colors chosen for
 * the text and logo and the contrast each element reaches, backing included.
 */
export function analyze2026(
  key: FormatKey,
  design: DesignState,
  t = 0,
): ContrastReport | null {
  const f = FORMATS[key]
  // Thumbnail text is always white on a darkened backdrop, with a shadow.
  if (f.layout.thumbnail) return null
  const s = forSize(f, design)
  measureCtx ??= document.createElement('canvas').getContext('2d')
  if (!measureCtx) return null
  const p = plan(measureCtx, f, s, t)
  if (!p.text && !p.logo && !p.episode) return null
  const g = s.gradientSpec
  const aspect = f.w / f.h
  const items: ContrastItem[] = []
  const textAreas: { key: ContrastItem['key']; box: Box; need: number }[] = [
    ...(p.text?.areas ?? []),
    ...(p.episode
      ? [{ key: 'episode' as const, box: p.episode.box, need: LABEL.need }]
      : []),
  ]
  const boxed = p.text?.box ? boxColors(p.textTone) : null
  for (const a of textAreas) {
    if (a.key === 'headline' && p.headlineColor) {
      const red = p.headlineColor
      const box = frac(f, a.box)
      const r = boxed
        ? Math.min(...boxed.fill.map((c) => contrast(c, red)))
        : null
      items.push({
        key: a.key,
        ratio: r ?? areaContrastHex(g, aspect, box, red, p.scrim, t),
        loopRatio: r ?? areaContrastHex(g, aspect, box, red, p.scrim, 'loop'),
        large: a.need <= 3,
      })
      continue
    }
    if (boxed && a.key !== 'episode') {
      // On the title box: the contrast with its lightest (or darkest) color.
      const r = Math.min(...boxed.fill.map((c) => contrast(c, boxed.text)))
      items.push({ key: a.key, ratio: r, loopRatio: r, large: a.need <= 3 })
      continue
    }
    items.push({
      key: a.key,
      ratio: areaContrast(g, aspect, frac(f, a.box), p.textTone, p.scrim, t),
      loopRatio: areaContrast(
        g,
        aspect,
        frac(f, a.box),
        p.textTone,
        p.scrim,
        'loop',
      ),
      large: a.need <= 3,
    })
  }
  if (p.logo?.style === 'tile') {
    const r = contrast(tileMarkColor(p.logoColor), PALETTE.white)
    items.push({ key: 'logo', ratio: r, loopRatio: r, large: true })
  } else if (p.logo && p.logoBeside && boxed) {
    // Beside the label in the title box: against the box, like the text.
    const r = Math.min(...boxed.fill.map((c) => contrast(c, p.logoColor)))
    items.push({ key: 'logo', ratio: r, loopRatio: r, large: true })
  } else if (p.logo) {
    // Beside the label, the backing reaches the logo too.
    const scrim = p.logoBeside ? p.scrim : null
    const box = frac(f, logoRect(p.logo))
    items.push({
      key: 'logo',
      ratio: areaContrastHex(g, aspect, box, p.logoColor, scrim, t),
      loopRatio: areaContrastHex(g, aspect, box, p.logoColor, scrim, 'loop'),
      large: true,
    })
  }
  const best = (areas: ToneArea[]) => {
    if (!areas.length) return Infinity
    const sc = toneScores(g, aspect, areas, t)
    return Math.max(sc.light, sc.dark)
  }
  const noneOk =
    s.textTone === 'auto' &&
    ((!boxed &&
      best(textAreas.map((a) => ({ box: frac(f, a.box), need: a.need }))) <
        1) ||
      (p.logo &&
      s.logoColor === 'auto' &&
      p.logo.style !== 'tile' &&
      !(p.logoBeside && boxed)
        ? best([{ box: frac(f, logoRect(p.logo)), need: 3 }]) < 1
        : false))
  return {
    textTone: p.text || p.episode ? p.textTone : null,
    logoTone: p.logo ? p.logoTone : null,
    logoColor: p.logo ? p.logoColor : null,
    logoAuto: s.logoColor === 'auto',
    auto: s.textTone === 'auto',
    items,
    noneOk,
    headlineRed: !!p.headlineColor,
    moves: g.motion > 0,
  }
}

/**
 * The logo's width and height for a style, `markH` tall (a tile is
 * `tile`× that, with the mark at 60% of its side). Wide marks keep their
 * height within a square.
 */
export function logoBoxSize(style: LogoStyle, markH: number, tile: number) {
  if (style === 'tile') return { w: markH * tile, h: markH * tile }
  const piece = style === 'none' ? 'mark' : style
  const aspect = logoAspect(piece)
  // A mark fits a square; the full logo and wordmark keep their height.
  if (piece === 'mark' && aspect > 1) return { w: markH, h: markH / aspect }
  return { w: markH * aspect, h: markH }
}

/** The title box's colors: dark with light text, or white with dark text. */
function boxColors(tone: Tone) {
  return tone === 'light'
    ? { fill: [PALETTE.black, PALETTE.ink], text: TEXT_LIGHT }
    : { fill: [PALETTE.white, PALETTE.mist], text: TEXT_DARK }
}

/** The title box: rounded, with an edge and a soft glow in the ring color. */
function drawTitleBox(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  box: Box,
  tone: Tone,
  ring: string,
) {
  const m = Math.min(f.w, f.h)
  const [x0, y0, x1, y1] = box
  const { fill } = boxColors(tone)
  const scale = ctx.getTransform().a || 1
  ctx.save()
  roundRect(ctx, x0, y0, x1 - x0, y1 - y0, m * 0.028)
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  g.addColorStop(0, fill[0])
  g.addColorStop(1, fill[1])
  ctx.fillStyle = g
  ctx.shadowColor = ring
  ctx.shadowBlur = m * 0.03 * scale
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.lineWidth = m * 0.005
  ctx.strokeStyle = ring
  ctx.stroke()
  ctx.restore()
}

/** The tile's mark: Poster red when the logo is red, otherwise black. */
export const tileMarkColor = (color: string) =>
  color === LOGO_HEX.red ? LOGO_HEX.red : LOGO_HEX.black

/** Draws the logo as supplied, in one color. */
export function drawLogo(
  ctx: CanvasRenderingContext2D,
  logo: LogoBox,
  color: string,
) {
  if (logo.style !== 'tile') {
    drawLogoPiece(ctx, logo.style, logo.x, logo.y, logo.w, logo.h, color)
    return
  }
  // White app-icon tile, with the mark in black (or the accent).
  const scale = ctx.getTransform().a || 1
  ctx.save()
  ctx.translate(logo.x, logo.y)
  roundRect(ctx, 0, 0, logo.w, logo.h, logo.w * 0.22)
  const g = ctx.createLinearGradient(0, 0, 0, logo.h)
  g.addColorStop(0, PALETTE.white)
  g.addColorStop(1, PALETTE.mist)
  ctx.fillStyle = g
  ctx.shadowColor = 'rgba(0,0,0,0.3)'
  ctx.shadowBlur = logo.w * 0.12 * scale
  ctx.shadowOffsetY = logo.w * 0.03 * scale
  ctx.fill()
  ctx.restore()
  const side = logo.w * 0.6
  const aspect = logoAspect('mark')
  const mw = aspect >= 1 ? side : side * aspect
  const mh = aspect >= 1 ? side / aspect : side
  drawLogoPiece(
    ctx,
    'mark',
    logo.x + (logo.w - mw) / 2,
    logo.y + (logo.h - mh) / 2,
    mw,
    mh,
    tileMarkColor(color),
  )
}

const tagHeight = (size: number, role: boolean) =>
  size * 1.6 + (role ? size * 0.42 * 1.7 : 0)

/** Top of the tallest name tag, which snapped faces stay above. */
function tagTop(f: FormatSpec, s: DesignState) {
  const L = layout(f, s).speakers
  const named = s.speakers.filter((sp) => sp.name.trim())
  if (!named.length) return f.h
  const role = named.some((sp) => sp.role.trim())
  return L.tagBottom - tagHeight(L.tagSize, role)
}

function drawNameTags(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  s: DesignState,
  placements: SpeakerPlacement[],
): SpeakerHit[] {
  const L = layout(f, s).speakers
  const size = L.tagSize
  const hits: SpeakerHit[] = []
  placements.forEach((p, i) => {
    const sp = s.speakers[i]
    const name = sp.name.trim()
    const role = sp.role.trim().toUpperCase()
    if (!name) return

    const maxTextW = Math.min(p.slotW * 0.9, f.w * 0.8)
    ctx.font = `500 ${size}px ${FONT_SANS}`
    setLetterSpacing(ctx, -size * 0.01)
    const nameW = Math.min(ctx.measureText(name).width, maxTextW)
    const roleSize = size * 0.42
    let roleW = 0
    if (role) {
      ctx.font = `500 ${roleSize}px ${FONT_MONO}`
      setLetterSpacing(ctx, roleSize * 0.1)
      roleW = Math.min(ctx.measureText(role).width, maxTextW)
    }
    setLetterSpacing(ctx, 0)

    const padX = size * 0.6
    const tagW = Math.max(nameW, roleW) + padX * 2
    const tagH = tagHeight(size, Boolean(role))
    const { x: tx, y: ty } = placeTag(
      f,
      p,
      sp.tag[f.key],
      tagW,
      tagH,
      L.tagBottom,
      layout(f, s).pad * 0.5,
    )
    hits.push({ id: p.id, x: tx, y: ty, w: tagW, h: tagH })

    roundRect(ctx, tx, ty, tagW, tagH, size * 0.4)
    ctx.fillStyle = TEXT_DARK
    ctx.fill()

    const cx = tx + tagW / 2
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = TEXT_LIGHT
    ctx.font = `500 ${size}px ${FONT_SANS}`
    setLetterSpacing(ctx, -size * 0.01)
    const nameBaseline = ty + size * 0.8 + (size * CAP) / 2
    ctx.fillText(name, cx, nameBaseline, maxTextW)
    if (role) {
      ctx.font = `500 ${roleSize}px ${FONT_MONO}`
      setLetterSpacing(ctx, roleSize * 0.1)
      ctx.globalAlpha = 0.72
      ctx.fillStyle = PALETTE.mist
      ctx.fillText(role, cx, nameBaseline + roleSize * 1.8, maxTextW)
      ctx.globalAlpha = 1
    }
    setLetterSpacing(ctx, 0)
  })
  return hits
}

const toneColor = (t: Tone) => (t === 'light' ? TEXT_LIGHT : TEXT_DARK)

/** Draws the 2026 layout. The context is already scaled to format pixels. */
export function renderBrand2026(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  design: DesignState,
  opts: RenderOptions,
): Drawn {
  const s = forSize(f, design)
  const { logo, text, episode, textTone, logoColor, scrim, headlineColor } =
    plan(ctx, f, s, opts.toneT ?? opts.t ?? 0)

  // Render the gradient at the output's device pixels, so grain stays crisp.
  const bg = getGradientCanvas(
    s.gradientSpec,
    f.w * opts.scale,
    f.h * opts.scale,
    { t: opts.t ?? 0, scrim, live: opts.live },
  )
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bg, 0, 0, f.w, f.h)

  const keepClear: Box[] = text
    ? text.box
      ? [text.box]
      : text.areas.map((a) => a.box)
    : []
  if (logo) keepClear.push(logoRect(logo))
  const L = layout(f, s)
  const ring = ringColorOf(s)
  const named = s.speakers.filter((sp) => sp.name.trim())
  const placements = placeSpeakers(f, L.speakers, s, opts.photos, {
    keepClear,
    gap: L.pad * 0.5,
    chinMax: tagTop(f, s) - L.pad * 0.15,
    tagH: named.length
      ? tagHeight(
          L.speakers.tagSize,
          named.some((sp) => sp.role.trim()),
        )
      : 0,
    ring,
    tileColors: tileColorsOf(s, ring),
  })

  if (!s.photosInFront) drawSpeakerPhotos(ctx, placements, !!opts.preview)

  if (text?.box) drawTitleBox(ctx, f, text.box, textTone, ring)
  if (text) {
    ctx.fillStyle = toneColor(textTone)
    ctx.textAlign = text.align
    ctx.textBaseline = 'alphabetic'
    for (const b of text.blocks) {
      ctx.fillStyle =
        b.key === 'headline' && headlineColor
          ? headlineColor
          : toneColor(textTone)
      ctx.font = b.font
      setLetterSpacing(ctx, b.spacing)
      b.lines.forEach((line, i) =>
        ctx.fillText(line, b.x ?? text.x, b.baselines[i]),
      )
    }
    setLetterSpacing(ctx, 0)
  }
  if (episode) drawEpisode(ctx, episode, toneColor(textTone))

  if (s.photosInFront) drawSpeakerPhotos(ctx, placements, !!opts.preview)
  const tags = drawNameTags(ctx, f, s, placements)

  if (logo) drawLogo(ctx, logo, logoColor)
  return { placements, tags }
}
