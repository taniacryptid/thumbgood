/**
 * The video thumbnail layout, for YouTube and other video thumbnails that are
 * mostly seen at 200–400px wide: a large speaker cut-out in front of a large
 * brand mark (or the bare gradient), a very large headline over the
 * speaker's shoulders with *highlighted* words on accent-colored chips, the
 * series name (in an outlined box, or not) in one top corner and the logo in
 * the other.
 *
 * The background is the brand gradient from the gradient generator's shader,
 * with its grain and Backing, and the text is white or Off-black, chosen and
 * checked as in the other layouts (the logo is white, black or Poster red).
 * The Banner look sets the headline across an Off-black band, lettered in the
 * gradient's bright colors; the Portrait look puts a large photo on one side
 * and stacks the headline on the other, each line set to fill the column.
 */

import { PALETTE, TEXT_DARK, TEXT_LIGHT, contrast } from './brand'
import {
  CAP,
  DISPLAY_WEIGHT,
  FONT_DISPLAY,
  FONT_LABEL,
  FONT_MONO,
  LABEL_WEIGHT,
  byDrawOrder,
  drawPhoto,
  drawPlaceholder,
  roundRect,
  setLetterSpacing,
  speakerItems,
  type Box,
  type Drawn,
  type RenderOptions,
  type SpeakerItem,
  type SpeakerPlacement,
} from './draw'
import type { FormatSpec, ThumbnailSpec } from './formats'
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
import { drawLogoPiece, logoAspect, logoHex } from './logo'
import {
  drawLogo,
  logoBoxSize,
  tileMarkColor,
  labelOf,
  ringColorOf,
  type ContrastItem,
  type ContrastReport,
  type LogoBox,
} from './render-2026'
import type { DesignState, ThumbSpeaker } from './state'

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

/* ---------- Headline with highlights ---------- */

/** A run of letters, highlighted or not. Words can mix both. */
interface Part {
  text: string
  hi: boolean
}

interface Word {
  parts: Part[]
  /** Starts a new line, because the headline has a line break here. */
  br: boolean
}

/**
 * The headline's words. Text between asterisks is highlighted, as in
 * "Ship it with *AI agents*"; line breaks are kept.
 */
export function parseHeadline(text: string): Word[] {
  const words: Word[] = []
  let hi = false
  let word: Word | null = null
  let br = false
  for (const ch of text) {
    if (ch === '*') {
      hi = !hi
      continue
    }
    if (ch === '\n') {
      word = null
      br = words.length > 0
      continue
    }
    if (/\s/.test(ch)) {
      word = null
      continue
    }
    if (!word) {
      word = { parts: [], br }
      br = false
      words.push(word)
    }
    const last = word.parts[word.parts.length - 1]
    if (last && last.hi === hi) last.text += ch
    else word.parts.push({ text: ch, hi })
  }
  return words
}

/** A piece of a line, at `x` from the line's start. */
interface Segment {
  text: string
  hi: boolean
  x: number
  w: number
}

interface Line {
  segments: Segment[]
  width: number
}

/**
 * Lays out one line: neighboring highlighted words share one chip, and each
 * chip adds `padX` on both sides.
 */
function layoutLine(
  ctx: CanvasRenderingContext2D,
  words: Word[],
  padX: number,
): Line {
  const runs: Part[] = []
  words.forEach((w, i) => {
    w.parts.forEach((p, j) => {
      const last = runs[runs.length - 1]
      const sep = i > 0 && j === 0 ? ' ' : ''
      if (last && last.hi === p.hi) last.text += sep + p.text
      else if (p.hi) {
        if (last && sep) last.text += sep
        runs.push({ text: p.text, hi: true })
      } else runs.push({ text: sep + p.text, hi: false })
    })
  })
  let x = 0
  const segments = runs.map((r) => {
    if (r.hi) x += padX
    const w = ctx.measureText(r.text).width
    const seg = { text: r.text, hi: r.hi, x, w }
    x += w + (r.hi ? padX : 0)
    return seg
  })
  return { segments, width: x }
}

export interface HeadlineLayout {
  lines: Line[]
  size: number
  font: string
  spacing: number
  padX: number
  /** Left edge of each line. */
  xs: number[]
  baselines: number[]
  box: Box
  /** Portrait: each line's own size, when the lines differ. */
  perLine?: { size: number; font: string; spacing: number; padX: number }[]
  /** Banner: the Off-black band behind the headline. */
  band?: Box
}

/** Fills each line in turn, breaking where the user did and at `maxW`. */
function greedyWrap(
  ctx: CanvasRenderingContext2D,
  words: Word[],
  padX: number,
  maxW: number,
): Line[] {
  const lines: Line[] = []
  let current: Word[] = []
  for (const w of words) {
    const next = [...current, w]
    if (current.length && (w.br || layoutLine(ctx, next, padX).width > maxW)) {
      lines.push(layoutLine(ctx, current, padX))
      current = [w]
    } else current = next
  }
  if (current.length) lines.push(layoutLine(ctx, current, padX))
  return lines
}

/** Whether a line break before word `i` would split a highlight chip. */
const splitsChip = (words: Word[], i: number) =>
  i > 0 &&
  words[i - 1].parts[words[i - 1].parts.length - 1].hi &&
  words[i].parts[0].hi

/**
 * The best way to break the headline into lines that fit `maxW`: as few
 * lines as possible, then the most even ones, avoiding breaks inside a
 * highlight. Line breaks the user typed are kept. Null when nothing fits.
 */
function wrapHeadline(
  ctx: CanvasRenderingContext2D,
  words: Word[],
  padX: number,
  maxW: number,
  maxLines: number,
): Line[] | null {
  const n = words.length
  const forced = words.flatMap((w, i) => (i > 0 && w.br ? [i] : []))
  const optional = words.flatMap((w, i) => (i > 0 && !w.br ? [i] : []))
  const linesAt = (breaks: number[]) => {
    const cuts = [0, ...breaks, n]
    return cuts
      .slice(0, -1)
      .map((c, j) => layoutLine(ctx, words.slice(c, cuts[j + 1]), padX))
  }
  // Long headlines: fill each line in turn instead of trying every break.
  if (n > 16) {
    const lines = greedyWrap(ctx, words, padX, maxW)
    return lines.length <= maxLines && lines.every((l) => l.width <= maxW)
      ? lines
      : null
  }
  for (let extra = 0; forced.length + extra < maxLines; extra++) {
    let best: { lines: Line[]; cost: number } | null = null
    const pick = (from: number, chosen: number[]) => {
      if (chosen.length === extra) {
        const breaks = [...forced, ...chosen].sort((a, b) => a - b)
        const lines = linesAt(breaks)
        const widest = Math.max(...lines.map((l) => l.width))
        if (widest > maxW) return
        const cost =
          widest + chosen.filter((i) => splitsChip(words, i)).length * maxW
        if (!best || cost < best.cost) best = { lines, cost }
        return
      }
      for (let k = from; k < optional.length; k++) {
        pick(k + 1, [...chosen, optional[k]])
      }
    }
    pick(0, [])
    if (best) return (best as { lines: Line[] }).lines
  }
  return null
}

/**
 * Wraps the headline to two lines (three when it has two line breaks),
 * shrinking until it fits `maxW`.
 */
export function fitHeadline(
  ctx: CanvasRenderingContext2D,
  words: Word[],
  base: number,
  maxW: number,
  font: (size: number) => string,
  spacing: (size: number) => number,
): Omit<HeadlineLayout, 'xs' | 'baselines' | 'box'> {
  const breaks = words.filter((w) => w.br).length
  const maxLines = Math.max(2, Math.min(3, breaks + 1))
  const min = base * 0.45
  let size = base
  for (;;) {
    ctx.font = font(size)
    setLetterSpacing(ctx, spacing(size))
    const padX = size * 0.14
    // At the smallest size, wrap to as many lines as it takes.
    const lines =
      wrapHeadline(ctx, words, padX, maxW, maxLines) ??
      (size <= min ? greedyWrap(ctx, words, padX, maxW) : null)
    setLetterSpacing(ctx, 0)
    if (lines) {
      return { lines, size, font: font(size), spacing: spacing(size), padX }
    }
    size = Math.max(min, size * 0.95)
  }
}

/* ---------- Layout ---------- */

type AreaKey = 'label' | 'details' | 'headline'

/** A text area, for the text color and the contrast check. */
interface TextArea {
  key: AreaKey
  box: Box
  need: number
}

interface LabelBox {
  /** The box's outline, or with no box the text's bounds. */
  box: Box
  /** Draw the outlined box around the text. */
  boxed: boolean
  /** The main text, in the sans font (or the mono font when it's only the date). */
  text: string
  font: string
  spacing: number
  baseline: number
  x: number
  /** Small mono text: in the box's top edge, or above the text. */
  small: {
    text: string
    font: string
    spacing: number
    x: number
    baseline: number
    w: number
  } | null
  areas: TextArea[]
  lineWidth: number
  radius: number
}

function layoutLabel(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  s: DesignState,
  side: 'left' | 'right',
): LabelBox | null {
  const T = f.layout.text
  const pad = f.layout.pad
  const label = labelOf(s)
  const details = s.details.trim().toUpperCase()
  // With only a date line, it becomes the main text.
  const main = label || details
  if (!main) return null
  const mono = !label
  const boxed = s.thumbLabelBox
  const maxW = f.w * 0.42
  let size = (mono ? T.labelSize * 0.62 : T.labelSize) * s.titleScale
  const fontOf = (px: number) =>
    mono ? `500 ${px}px ${FONT_MONO}` : `${LABEL_WEIGHT} ${px}px ${FONT_LABEL}`
  const spacingOf = (px: number) => (mono ? px * 0.1 : -px * 0.015)
  let w: number
  for (;;) {
    ctx.font = fontOf(size)
    setLetterSpacing(ctx, spacingOf(size))
    w = ctx.measureText(main).width - (mono ? spacingOf(size) : 0)
    if (w <= maxW || size <= T.labelSize * 0.4) break
    size *= 0.95
  }
  w = Math.min(w, maxW)
  setLetterSpacing(ctx, 0)
  const base = T.labelSize * s.titleScale
  const padX = boxed ? base * 0.44 : 0
  const padY = boxed ? base * 0.4 : 0
  const capH = size * CAP

  // The small line, when there's a series name to go with it.
  const ds = T.detailsSize * s.titleScale
  const smallFont = `500 ${ds}px ${FONT_MONO}`
  const smallSpacing = ds * 0.12
  let smallW = 0
  if (label && details) {
    ctx.font = smallFont
    setLetterSpacing(ctx, smallSpacing)
    smallW = Math.min(ctx.measureText(details).width - smallSpacing, maxW)
    setLetterSpacing(ctx, 0)
  }
  // Without a box, the small line sits above the name, like a label.
  const smallAbove = !boxed && smallW > 0
  const textTop = pad + (smallAbove ? ds * CAP + ds * 0.95 : 0)
  const boxW = Math.max(w, smallAbove ? smallW : 0) + padX * 2
  const boxH = textTop - pad + capH + padY * 2 + (boxed ? 0 : size * 0.22)
  const x0 = side === 'left' ? pad : f.w - pad - boxW
  const box: Box = [x0, pad, x0 + boxW, pad + boxH]
  const baseline = textTop + padY + capH

  let small: LabelBox['small'] = null
  if (smallW > 0) {
    small = {
      text: details,
      font: smallFont,
      spacing: smallSpacing,
      x: x0 + padX,
      // In the box's top edge, or above the name.
      baseline: boxed ? pad + (ds * CAP) / 2 : pad + ds * CAP,
      w: boxed ? Math.min(smallW, boxW - padX * 1.2) : smallW,
    }
  }
  const areas: TextArea[] = [
    {
      key: mono ? 'details' : 'label',
      box: [x0 + padX, baseline - capH, x0 + padX + w, baseline + size * 0.22],
      // The series name is large, bold text; the date line is small.
      need: mono ? 4.5 : 3,
    },
  ]
  if (small) {
    areas.push({
      key: 'details',
      box: [
        small.x,
        small.baseline - ds * CAP,
        small.x + small.w,
        small.baseline + ds * 0.22,
      ],
      need: 4.5,
    })
  }
  return {
    box,
    boxed,
    text: main,
    font: fontOf(size),
    spacing: spacingOf(size),
    baseline,
    x: x0 + padX,
    small,
    areas,
    lineWidth: Math.max(1.5, base * 0.075),
    radius: base * 0.18,
  }
}

function layoutLogo(
  f: FormatSpec,
  s: DesignState,
  label: LabelBox | null,
): LogoBox | null {
  if (s.logo2026 === 'none') return null
  // Thumbnails are seen small, so the logo is half again as large.
  const markH = s.logoSize * Math.min(f.w, f.h) * 1.5
  const style = s.logo2026
  const { w, h } = logoBoxSize(style, markH, 1.3)
  const pad = f.layout.pad
  const left = s.logoPosition[1] === 'l'
  // Level with the box, or with the series name when there's no box.
  const mid = label
    ? label.boxed
      ? (label.box[1] + label.box[3]) / 2
      : (label.areas[0].box[1] + label.baseline) / 2
    : null
  const y = mid === null ? pad : Math.max(pad * 0.5, mid - h / 2)
  return {
    style,
    pos: left ? 'tl' : 'tr',
    x: left ? pad : f.w - pad - w,
    y,
    w,
    h,
  }
}

/**
 * Which side the speakers stand on. Portrait always has them on one side,
 * so Center counts as Left there.
 */
const sideOf = (s: DesignState): ThumbSpeaker =>
  s.thumbLook === 'portrait' && s.thumbSpeaker === 'center'
    ? 'left'
    : s.thumbSpeaker

/** Where the speakers stand: the middle of their group. */
const groupX = (f: FormatSpec, s: DesignState) => {
  const side = sideOf(s)
  return side === 'left' ? f.w * 0.27 : side === 'right' ? f.w * 0.73 : f.w / 2
}

/** Portrait: the headline's column, on the half away from the speakers. */
const portraitColumn = (f: FormatSpec, s: DesignState): [number, number] =>
  s.speakers.length === 0
    ? [f.layout.pad, f.w - f.layout.pad]
    : sideOf(s) === 'right'
      ? [f.layout.pad, f.w * 0.45]
      : [f.w * 0.55, f.w - f.layout.pad]

/**
 * The face size for `n` speakers. Portrait shows them larger, and keeps a
 * group within its half of the frame.
 */
function faceOf(
  f: FormatSpec,
  s: DesignState,
  n: number,
  bandTop: number | null = null,
) {
  const face =
    f.layout.speakers.faceHeight * THUMB_FACE[Math.min(3, Math.max(0, n - 1))]
  // Banner: small enough for the head to stand above the band.
  if (bandTop !== null) {
    return Math.min(face, (bandTop - f.layout.pad * 0.35) / 2.3)
  }
  if (s.thumbLook !== 'portrait') return face
  return Math.min(face * 1.12, (f.w * 0.52) / ((n - 1) * 1.9 + 2.2))
}

/** Face size for one to four speakers, as a share of the layout's. */
const THUMB_FACE = [1, 0.82, 0.7, 0.6]

/**
 * The speakers, large, with their eyes a third of the way down, side by side
 * around `groupX`. Heads stay under the series name and logo. Nudges zoom
 * around the eyes.
 */
function placeThumbSpeakers(
  f: FormatSpec,
  s: DesignState,
  items: SpeakerItem[],
  keepClear: Box[],
  bandTop: number | null = null,
): SpeakerPlacement[] {
  const n = items.length
  if (!n) return []
  const portrait = s.thumbLook === 'portrait'
  let face = faceOf(f, s, n, bandTop)
  const gap = f.layout.pad * 0.3
  if (bandTop !== null) {
    // Banner: heads under the series name or logo shrink (all together) to
    // fit between it and the band, instead of being pushed into the band.
    const step0 = face * 2.15
    items.forEach((it, i) => {
      const fr = it.framing
      const cx = groupX(f, s) + (i - (n - 1) / 2) * step0
      const k0 = face / Math.max(1, (fr.chin - fr.eyes) * it.ih)
      const half = (fr.width * it.iw * k0) / 2
      let minTop = f.layout.pad * 0.35
      for (const b of keepClear) {
        if (b[0] < cx + half && b[2] > cx - half)
          minTop = Math.max(minTop, b[3] + gap)
      }
      const r = (fr.eyes - fr.top) / Math.max(0.01, fr.chin - fr.eyes)
      face = Math.min(face, (bandTop - minTop) / (r + 1.25))
    })
  }
  const step = face * (portrait ? 1.9 : 2.15)
  const gx = groupX(f, s)
  const centers = items.map((_, i) => gx + (i - (n - 1) / 2) * step)
  const lo = centers[0] - face * 1.1
  const hi = centers[n - 1] + face * 1.1
  const shift = lo < 0 ? -lo : hi > f.w ? f.w - hi : 0
  // Portrait's larger faces sit a little lower, nearer the middle.
  // On the banner, chins stay above the band.
  const eyeY = Math.min(
    f.h * (portrait ? 0.42 : 0.335),
    bandTop === null ? Infinity : bandTop - face * 1.25,
  )
  return items.map((it, i) => {
    const fr = it.framing
    const adj = s.speakers[i].adjust[f.key]
    const k0 = face / Math.max(1, (fr.chin - fr.eyes) * it.ih)
    const cx = centers[i] + shift
    // Lower the head when it would touch the series name or the logo.
    const half = (fr.width * it.iw * k0) / 2
    const top = eyeY - (fr.eyes - fr.top) * it.ih * k0
    let minTop = f.layout.pad * 0.35
    for (const b of keepClear) {
      if (b[0] < cx + half && b[2] > cx - half)
        minTop = Math.max(minTop, b[3] + gap)
    }
    // On the banner, never so far that the chin goes into the band.
    const dy = Math.min(
      Math.max(0, minTop - top),
      bandTop === null ? Infinity : Math.max(0, bandTop - face * 1.1 - eyeY),
    )
    const k = k0 * adj.scale
    const w = it.iw * k
    const h = it.ih * k
    const fx = it.flip ? 1 - fr.cx : fr.cx
    const x = cx + adj.x
    const y = eyeY + dy - fr.eyes * h + adj.y
    return {
      id: it.id,
      cx: x,
      slotW: step,
      rect: { x: x - fx * w, y, w, h },
      image: it.image,
      flip: it.flip,
      followY: 0,
      extendTo: f.h,
      z: n >= 3 ? -Math.abs(i - (n - 1) / 2) : 0,
      mystery: false,
    }
  })
}

/** The headline's lines, on the bottom margin beside or over the speakers. */
function layoutHeadline(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  s: DesignState,
  T: ThumbnailSpec,
  keepClear: Box[],
): HeadlineLayout | null {
  const raw = s.subtitle.trim() ? s.subtitle : s.title
  const words = parseHeadline(raw)
  if (!words.length) return null
  if (s.thumbLook === 'banner') return layoutBannerHeadline(ctx, f, s, words)
  if (s.thumbLook === 'portrait') {
    return layoutStackedHeadline(ctx, f, s, words, keepClear)
  }
  const center = s.thumbSpeaker === 'center' || s.speakers.length === 0
  const maxW = center ? T.headlineWidth.center : T.headlineWidth.side
  const { fontOf, spacingOf } = headlineType()
  const fit = fitHeadline(
    ctx,
    words,
    f.layout.text.headlineSize * headlineScale(s),
    maxW,
    fontOf,
    spacingOf,
  )
  const lh = fit.size * 0.98
  const pad = f.layout.pad
  const last = f.h - pad - fit.size * 0.06
  const baselines = fit.lines.map(
    (_, i) => last - (fit.lines.length - 1 - i) * lh,
  )
  const widest = Math.max(...fit.lines.map((l) => l.width))
  const xs = fit.lines.map((l) =>
    center
      ? (f.w - l.width) / 2
      : s.thumbSpeaker === 'right'
        ? pad
        : f.w - pad - widest,
  )
  const x0 = Math.min(...xs)
  return {
    ...fit,
    xs,
    baselines,
    box: [
      x0,
      baselines[0] - fit.size * CAP - fit.size * 0.15,
      x0 + widest,
      last + fit.size * 0.22,
    ],
  }
}

/** The headline's typeface: the poster display font. */
function headlineType() {
  return {
    fontOf: (px: number) => `${DISPLAY_WEIGHT} ${px}px ${FONT_DISPLAY}`,
    spacingOf: (px: number) => -px * 0.01,
  }
}

const headlineScale = (s: DesignState) =>
  s.subtitle.trim() ? s.subtitleScale : s.titleScale

/**
 * Banner: the headline on one line across the frame when it fits at a
 * readable size (two lines otherwise), on an Off-black band that ends above
 * the bottom edge, so the speaker shows below it and video players' duration
 * badges don't cover it.
 */
function layoutBannerHeadline(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  s: DesignState,
  words: Word[],
): HeadlineLayout {
  const pad = f.layout.pad
  const maxW = f.w - pad * 2
  const base = f.layout.text.headlineSize * headlineScale(s)
  const { fontOf, spacingOf } = headlineType()
  let fit: Omit<HeadlineLayout, 'xs' | 'baselines' | 'box'> | null = null
  if (!words.some((w) => w.br)) {
    ctx.font = fontOf(base)
    setLetterSpacing(ctx, spacingOf(base))
    const one = layoutLine(ctx, words, base * 0.14)
    const size = Math.min(base * 1.15, (base * maxW) / one.width)
    if (size >= base * 0.7) {
      ctx.font = fontOf(size)
      setLetterSpacing(ctx, spacingOf(size))
      const padX = size * 0.14
      const line = layoutLine(ctx, words, padX)
      fit = {
        lines: [line],
        size,
        font: fontOf(size),
        spacing: spacingOf(size),
        padX,
      }
    }
    setLetterSpacing(ctx, 0)
  }
  fit ??= fitHeadline(ctx, words, base, maxW, fontOf, spacingOf)
  const lh = fit.size * 0.98
  const padY = fit.size * 0.4
  const bandBottom = f.h * 0.9
  const last = bandBottom - padY - fit.size * 0.2
  const baselines = fit.lines.map(
    (_, i) => last - (fit.lines.length - 1 - i) * lh,
  )
  const widest = Math.max(...fit.lines.map((l) => l.width))
  const center = s.thumbSpeaker === 'center' || s.speakers.length === 0
  const xs = fit.lines.map((l) => (center ? (f.w - l.width) / 2 : pad))
  const x0 = Math.min(...xs)
  const top = baselines[0] - fit.size * CAP
  return {
    ...fit,
    xs,
    baselines,
    box: [x0, top - fit.size * 0.15, x0 + widest, last + fit.size * 0.22],
    band: [0, top - padY, f.w, bandBottom],
  }
}

/** All the ways to break `words` into `count` lines, keeping typed breaks. */
function breakings(words: Word[], count: number): number[][] {
  const forced = words.flatMap((w, i) => (i > 0 && w.br ? [i] : []))
  const optional = words.flatMap((w, i) => (i > 0 && !w.br ? [i] : []))
  const extra = count - 1 - forced.length
  if (extra < 0 || extra > optional.length) return []
  const out: number[][] = []
  const pick = (from: number, chosen: number[]) => {
    if (chosen.length === extra) {
      out.push([...forced, ...chosen].sort((a, b) => a - b))
      return
    }
    for (let k = from; k < optional.length; k++) {
      pick(k + 1, [...chosen, optional[k]])
    }
  }
  pick(0, [])
  return out
}

/**
 * Portrait: the headline stacked in the column beside the speakers, each
 * line set at the size that fills the column's width (a short line at most
 * 2.4 times the smallest), centered in the height left under the series name
 * and logo. Picks the number of lines that gives the largest type, favoring
 * fewer lines, and never splits a highlight chip when it can help it. Line
 * breaks the user typed are kept.
 */
export function layoutStackedHeadline(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  s: DesignState,
  words: Word[],
  keepClear: Box[],
): HeadlineLayout {
  const pad = f.layout.pad
  const [cx0, cx1] = portraitColumn(f, s)
  const colW = cx1 - cx0
  let top = pad
  for (const b of keepClear) {
    if (b[0] < cx1 && b[2] > cx0) top = Math.max(top, b[3] + pad * 0.6)
  }
  const bottom = f.h - pad
  const room = Math.max(1, bottom - top)
  const { fontOf, spacingOf } = headlineType()
  const M = 100
  ctx.font = fontOf(M)
  setLetterSpacing(ctx, spacingOf(M))
  const gapOf = (a: number, b: number) => Math.min(a, b) * 0.26
  const sizesFor = (lines: Line[]) => {
    const fill = lines.map((l) => (M * colW) / Math.max(1, l.width))
    const cap = Math.min(...fill) * 2.4
    const raw = fill.map((x) => Math.min(x, cap, f.h * 0.42))
    const height = (sz: number[]) =>
      sz.reduce((a, x) => a + x * CAP, 0) +
      sz.slice(1).reduce((a, x, i) => a + gapOf(sz[i], x), 0) +
      sz[sz.length - 1] * 0.2
    const k = Math.min(1, room / height(raw))
    return raw.map((x) => x * k)
  }
  type Pick = { lines: Line[]; sizes: number[]; score: number }
  let best: Pick | null = null
  const n = words.length
  const typed = words.filter((w) => w.br).length
  for (
    let count = typed + 1;
    // Typed line breaks set the stack; otherwise one to three lines.
    count <= (typed ? typed + 1 : Math.min(n, 3));
    count++
  ) {
    const options = n > 20 && !typed ? [] : breakings(words, count)
    for (const breaks of options) {
      const cuts = [0, ...breaks, n]
      const lines = cuts
        .slice(0, -1)
        .map((c, j) => layoutLine(ctx, words.slice(c, cuts[j + 1]), M * 0.14))
      const sizes = sizesFor(lines)
      const split = breaks.filter((i) => splitsChip(words, i)).length
      const score =
        Math.min(...sizes) * 0.78 ** (count - typed - 1) * 0.5 ** split
      if (!best || score > best.score) best = { lines, sizes, score }
    }
  }
  // Long headlines with no typed breaks: as many even lines as it takes.
  if (!best) {
    const lines = greedyWrap(ctx, words, M * 0.14, (colW * M) / (f.h * 0.12))
    best = { lines, sizes: sizesFor(lines), score: 0 }
  }
  setLetterSpacing(ctx, 0)
  // The size slider shrinks the stack, or lets short lines grow to fill.
  const scale = headlineScale(s)
  const sizes = best.sizes.map((x, i) =>
    Math.min(x * scale, (M * colW) / Math.max(1, best.lines[i].width)),
  )
  const lines = best.lines.map((l, i) => {
    const k = sizes[i] / M
    return {
      width: l.width * k,
      segments: l.segments.map((g) => ({ ...g, x: g.x * k, w: g.w * k })),
    }
  })
  const heights =
    sizes.reduce((a, x) => a + x * CAP, 0) +
    sizes.slice(1).reduce((a, x, i) => a + gapOf(sizes[i], x), 0)
  const widest = Math.max(...lines.map((l) => l.width))
  const x0 = cx0 + (colW - widest) / 2
  let y = top + Math.max(0, (room - heights) / 2)
  const baselines = sizes.map((x, i) => {
    y += (i ? gapOf(sizes[i - 1], x) : 0) + x * CAP
    return y
  })
  const perLine = sizes.map((x) => ({
    size: x,
    font: fontOf(x),
    spacing: spacingOf(x),
    padX: x * 0.14,
  }))
  const smallest = Math.min(...sizes)
  return {
    lines,
    size: smallest,
    font: fontOf(smallest),
    spacing: spacingOf(smallest),
    padX: smallest * 0.14,
    perLine,
    xs: lines.map(() => x0),
    baselines,
    box: [
      x0,
      baselines[0] - sizes[0] * CAP - sizes[0] * 0.15,
      x0 + widest,
      baselines[baselines.length - 1] + sizes[sizes.length - 1] * 0.22,
    ],
  }
}

/**
 * Banner: the colors the headline is lettered in, from the gradient's trio
 * in order, keeping those with 3:1 against the Off-black band. With only one,
 * it runs from White; with none, from White to the accent.
 */
export function bannerColors(s: DesignState): string[] {
  const bright = [...new Set(s.gradientSpec.colors)].filter(
    (c) => contrast(c, PALETTE.black) >= 3,
  )
  if (bright.length >= 2) return bright
  if (bright.length === 1) return [PALETTE.white, bright[0]]
  return [PALETTE.white, ringColorOf(s)]
}

const frac = (f: FormatSpec, b: Box): ToneArea['box'] => [
  b[0] / f.w,
  b[1] / f.h,
  b[2] / f.w,
  b[3] / f.h,
]

const logoRect = (l: LogoBox): Box => [l.x, l.y, l.x + l.w, l.y + l.h]

/** The thumbnail's text and logo, their colors, and the backing. */
interface ThumbPlan {
  label: LabelBox | null
  logo: LogoBox | null
  headline: HeadlineLayout | null
  /** The headline's color. */
  textTone: Tone
  /** The series name's color. */
  labelTone: Tone
  logoTone: Tone
  /** The logo's #rrggbb color. */
  logoColor: string
  scrim: Scrim | null
}

/**
 * Lays out the text and logo and picks their colors as the other layouts
 * do: with Auto, white or Off-black, whichever reads better on the gradient,
 * for the series name and the logo. The headline sits over the speakers,
 * so Auto keeps it white there (with the backing
 * behind it) and only picks it on the bare gradient.
 */
function planThumbnail(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  s: DesignState,
  toneT: number,
): ThumbPlan {
  const T = f.layout.thumbnail!
  const logoLeft = s.logo2026 !== 'none' && s.logoPosition[1] === 'l'
  const label = layoutLabel(ctx, f, s, logoLeft ? 'right' : 'left')
  const logo = layoutLogo(f, s, label)
  const clear: Box[] = []
  if (label) clear.push(label.box)
  if (logo) clear.push(logoRect(logo))
  const headline = layoutHeadline(ctx, f, s, T, clear)
  const g = s.gradientSpec
  const aspect = f.w / f.h
  const pick = (areas: ToneArea[]): Tone =>
    areas.length ? pickTone(g, aspect, areas, toneT) : 'light'
  let textTone: Tone
  let labelTone: Tone
  let logoTone: Tone
  if (s.textTone === 'auto') {
    // Over the speakers the headline stays white, with
    // the backing behind it; only on the bare gradient is it picked.
    // Portrait's headline sits beside the photo, and Banner's on its band.
    const overPhotos =
      s.thumbLook === 'banner' ||
      (s.thumbLook !== 'portrait' && s.speakers.length > 0)
    textTone =
      !headline || overPhotos
        ? 'light'
        : pick([{ box: frac(f, headline.box), need: 3 }])
    labelTone = label
      ? pick(label.areas.map((a) => ({ box: frac(f, a.box), need: a.need })))
      : textTone
    logoTone =
      logo && logo.style !== 'tile'
        ? pick([{ box: frac(f, logoRect(logo)), need: 3 }])
        : labelTone
  } else {
    textTone = labelTone = logoTone = s.textTone
  }

  // Backing behind the headline, as in the other layouts. The banner's band
  // does that job there.
  let scrim: Scrim | null = null
  if (headline && s.backing > 0 && !headline.band) {
    const pad = 0.05 * Math.min(f.w, f.h)
    const [x0, y0, x1, y1] = headline.box
    scrim = {
      rect: frac(f, [x0 - pad, y0 - pad, x1 + pad, y1 + pad]),
      color: textTone === 'light' ? PALETTE.black : PALETTE.white,
      a: s.backing,
    }
  }
  return {
    label,
    logo,
    headline,
    textTone,
    labelTone,
    logoTone,
    logoColor: logoHex(s.logoColor, logoTone),
    scrim,
  }
}

/* ---------- Contrast ---------- */

let measureCtx: CanvasRenderingContext2D | null = null

/**
 * The thumbnail's contrast report: the series name, the small line, the
 * headline (outside its highlight chips, which are Off-black on the accent)
 * and the logo, against the gradient with the backing.
 */
export function analyzeThumbnail(
  f: FormatSpec,
  s: DesignState,
  t = 0,
): ContrastReport | null {
  measureCtx ??= document.createElement('canvas').getContext('2d')
  if (!measureCtx) return null
  const p = planThumbnail(measureCtx, f, s, t)
  if (!p.label && !p.headline && !p.logo) return null
  const g = s.gradientSpec
  const aspect = f.w / f.h
  const items: ContrastItem[] = []
  const measure = (
    key: ContrastItem['key'],
    box: Box,
    tone: Tone,
    need: number,
    scrim: Scrim | null,
  ) =>
    items.push({
      key,
      ratio: areaContrast(g, aspect, frac(f, box), tone, scrim, t),
      loopRatio: areaContrast(g, aspect, frac(f, box), tone, scrim, 'loop'),
      large: need <= 3,
    })
  for (const a of p.label?.areas ?? []) {
    measure(a.key, a.box, p.labelTone, a.need, null)
  }
  if (p.headline?.band) {
    // Lettered in the gradient's bright colors on the Off-black band.
    const r = Math.min(
      ...bannerColors(s).map((c) => contrast(c, PALETTE.black)),
    )
    items.push({ key: 'headline', ratio: r, loopRatio: r, large: true })
  } else if (p.headline) {
    measure('headline', p.headline.box, p.textTone, 3, p.scrim)
  }
  if (p.logo?.style === 'tile') {
    const r = contrast(tileMarkColor(p.logoColor), PALETTE.white)
    items.push({ key: 'logo', ratio: r, loopRatio: r, large: true })
  } else if (p.logo) {
    const box = frac(f, logoRect(p.logo))
    items.push({
      key: 'logo',
      ratio: areaContrastHex(g, aspect, box, p.logoColor, null, t),
      loopRatio: areaContrastHex(g, aspect, box, p.logoColor, null, 'loop'),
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
    best(
      (p.label?.areas ?? []).map((a) => ({
        box: frac(f, a.box),
        need: a.need,
      })),
    ) < 1
  return {
    textTone: p.label ? p.labelTone : p.headline ? p.textTone : null,
    logoTone: p.logo ? p.logoTone : null,
    logoColor: p.logo ? p.logoColor : null,
    logoAuto: s.logoColor === 'auto',
    auto: s.textTone === 'auto',
    items,
    noneOk,
    headlineRed: false,
    moves: g.motion > 0,
  }
}

/* ---------- Drawing ---------- */

const toneColor = (t: Tone) => (t === 'light' ? TEXT_LIGHT : TEXT_DARK)

/** A large brand mark behind the speakers, faintly, in the text color. */
function drawBigMark(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  cx: number,
  color: string,
) {
  const size = f.h * 1.2
  const aspect = logoAspect('mark')
  const w = aspect >= 1 ? size : size * aspect
  const h = aspect >= 1 ? size / aspect : size
  ctx.save()
  ctx.globalAlpha = 0.14
  drawLogoPiece(ctx, 'mark', cx - w / 2, f.h * 0.48 - h / 2, w, h, color)
  ctx.restore()
}

let scratch: HTMLCanvasElement | null = null

/**
 * One speaker, with a soft shadow to lift them off the backdrop and, for
 * cut-outs when chosen, a sticker outline. Drawn through a scratch canvas so
 * the outline and shadow follow the silhouette.
 */
function drawSpeaker(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  p: SpeakerPlacement,
  outline: { color: string; width: number } | null,
  blur: number,
  /** Portrait: fade the photo out from `fade[0]` to `fade[1]` across. */
  fade: [number, number] | null = null,
) {
  const scale = ctx.getTransform().a || 1
  const m = (outline?.width ?? 0) * 1.5 + 2
  const bottom = Math.max(p.rect.y + p.rect.h, p.extendTo ?? 0)
  const x0 = Math.max(p.rect.x - m, -m)
  const y0 = Math.max(p.rect.y - m, -m)
  const x1 = Math.min(p.rect.x + p.rect.w + m, f.w + m)
  const y1 = Math.min(bottom + m, f.h + m)
  const W = Math.ceil((x1 - x0) * scale)
  const H = Math.ceil((y1 - y0) * scale)
  if (W < 1 || H < 1) return
  scratch ??= document.createElement('canvas')
  if (scratch.width !== W || scratch.height !== H) {
    scratch.width = W
    scratch.height = H
  }
  const o = scratch.getContext('2d')
  if (!o) return
  o.setTransform(1, 0, 0, 1, 0, 0)
  o.clearRect(0, 0, W, H)
  o.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale)
  if (outline) {
    const steps = 20
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2
      o.save()
      o.translate(Math.cos(a) * outline.width, Math.sin(a) * outline.width)
      drawPhoto(o, p)
      o.restore()
    }
    o.save()
    o.globalCompositeOperation = 'source-in'
    o.fillStyle = outline.color
    o.fillRect(x0, y0, x1 - x0, y1 - y0)
    o.restore()
  }
  drawPhoto(o, p)
  if (fade) {
    const g = o.createLinearGradient(fade[0], 0, fade[1], 0)
    g.addColorStop(0, 'rgba(0,0,0,1)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    o.save()
    o.globalCompositeOperation = 'destination-in'
    o.fillStyle = g
    o.fillRect(x0, y0, x1 - x0, y1 - y0)
    o.restore()
  }
  ctx.save()
  ctx.shadowColor = rgba(PALETTE.black, 0.45)
  ctx.shadowBlur = blur * scale
  ctx.drawImage(scratch, x0, y0, x1 - x0, y1 - y0)
  ctx.restore()
}

/**
 * The headline: highlight chips in the accent, and the rest in the text color
 * with a soft shadow, or in `letters` (Banner's gradient lettering).
 */
function drawHeadline(
  ctx: CanvasRenderingContext2D,
  hl: HeadlineLayout,
  accent: string,
  tone: Tone,
  letters: CanvasGradient | null = null,
) {
  const scale = ctx.getTransform().a || 1
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  let chip = 0
  hl.lines.forEach((line, i) => {
    const L = hl.perLine?.[i] ?? hl
    const { size, padX } = L
    ctx.font = L.font
    setLetterSpacing(ctx, L.spacing)
    const x = hl.xs[i]
    const y = hl.baselines[i]
    for (const seg of line.segments) {
      if (seg.hi) {
        // An accent chip, tilted a little, alternating each time.
        const cx = x + seg.x + seg.w / 2
        const top = y - size * CAP - size * 0.15
        const h = size * (CAP + 0.36)
        ctx.save()
        ctx.translate(cx, top + h / 2)
        ctx.rotate(((chip++ % 2 ? 1.2 : -1.8) * Math.PI) / 180)
        roundRect(
          ctx,
          -seg.w / 2 - padX,
          -h / 2,
          seg.w + padX * 2,
          h,
          size * 0.14,
        )
        ctx.fillStyle = accent
        ctx.shadowColor = rgba(PALETTE.black, 0.35)
        ctx.shadowBlur = size * 0.2 * scale
        ctx.shadowOffsetY = size * 0.04 * scale
        ctx.fill()
        ctx.restore()
        ctx.fillStyle = TEXT_DARK
        ctx.fillText(seg.text, x + seg.x, y)
      } else {
        ctx.save()
        ctx.fillStyle = letters ?? toneColor(tone)
        // White text gets a soft shadow, so it reads over the speaker.
        if (tone === 'light' && !letters) {
          ctx.shadowColor = rgba(PALETTE.black, 0.55)
          ctx.shadowBlur = size * 0.22 * scale
          ctx.shadowOffsetY = size * 0.03 * scale
        }
        ctx.fillText(seg.text, x + seg.x, y)
        ctx.restore()
      }
    }
  })
  setLetterSpacing(ctx, 0)
}

function drawLabel(ctx: CanvasRenderingContext2D, l: LabelBox, color: string) {
  const [x0, y0, x1, y1] = l.box
  const r = l.radius
  ctx.save()
  if (l.boxed) {
    // The outline, with a gap in the top edge for the small text.
    ctx.beginPath()
    const gap = l.small
      ? [l.small.x - r * 0.8, l.small.x + l.small.w + r * 0.8]
      : null
    ctx.moveTo(gap ? gap[1] : x0 + r, y0)
    ctx.arcTo(x1, y0, x1, y1, r)
    ctx.arcTo(x1, y1, x0, y1, r)
    ctx.arcTo(x0, y1, x0, y0, r)
    ctx.arcTo(x0, y0, x1, y0, r)
    if (gap) ctx.lineTo(gap[0], y0)
    else ctx.closePath()
    ctx.lineWidth = l.lineWidth
    ctx.strokeStyle = color
    ctx.stroke()
  }

  ctx.fillStyle = color
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = l.font
  setLetterSpacing(ctx, l.spacing)
  ctx.fillText(l.text, l.x, l.baseline, x1 - x0)
  if (l.small) {
    ctx.font = l.small.font
    setLetterSpacing(ctx, l.small.spacing)
    ctx.fillText(
      l.small.text,
      l.small.x,
      l.small.baseline,
      l.small.w + l.small.spacing,
    )
  }
  setLetterSpacing(ctx, 0)
  ctx.restore()
}

/** Draws the video thumbnail. The context is already scaled to format pixels. */
export function renderThumbnail(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  s: DesignState,
  opts: RenderOptions,
): Drawn {
  const accent = ringColorOf(s)
  const { label, logo, headline, textTone, labelTone, logoColor, scrim } =
    planThumbnail(ctx, f, s, opts.toneT ?? opts.t ?? 0)
  const scale = ctx.getTransform().a || 1

  // The brand gradient fills the frame, with its grain and the backing.
  const bg = getGradientCanvas(s.gradientSpec, f.w * scale, f.h * scale, {
    t: opts.t ?? 0,
    scrim,
    live: opts.live,
  })
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bg, 0, 0, f.w, f.h)
  // Speakers.
  const items = speakerItems(s, opts.photos)
  const keepClear: Box[] = []
  if (label) keepClear.push(label.box)
  if (logo) keepClear.push(logoRect(logo))
  const bandTop = headline?.band?.[1] ?? null
  const placements = placeThumbSpeakers(f, s, items, keepClear, bandTop)
  const face = faceOf(f, s, items.length, bandTop)

  if (s.thumbLook === 'gradient' && s.speakers.length) {
    drawBigMark(ctx, f, groupX(f, s), toneColor(labelTone))
  }

  for (const p of byDrawOrder(placements)) {
    if (!p.image) {
      if (opts.preview) drawPlaceholder(ctx, p.rect)
      continue
    }
    const it = items.find((x) => x.id === p.id)
    const outline =
      s.thumbOutline && it?.cutout
        ? { color: PALETTE.white, width: face * 0.06 }
        : null
    // Portrait: the photo fades into the gradient before the headline.
    const fade: [number, number] | null =
      s.thumbLook !== 'portrait'
        ? null
        : sideOf(s) === 'right'
          ? [f.w * 0.5, f.w * 0.42]
          : [f.w * 0.5, f.w * 0.58]
    drawSpeaker(ctx, f, p, outline, face * 0.3, fade)
  }

  // Banner: the Off-black band across the speakers, with the headline in
  // the gradient's bright colors.
  let letters: CanvasGradient | null = null
  if (headline?.band) {
    const [bx0, by0, bx1, by1] = headline.band
    ctx.fillStyle = PALETTE.black
    ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0)
    const colors = bannerColors(s)
    letters = ctx.createLinearGradient(headline.box[0], 0, headline.box[2], 0)
    colors.forEach((c, i) =>
      letters!.addColorStop(colors.length > 1 ? i / (colors.length - 1) : 0, c),
    )
  }

  // Headline, series name and logo.
  if (headline) drawHeadline(ctx, headline, accent, textTone, letters)
  if (label) drawLabel(ctx, label, toneColor(labelTone))
  if (logo) drawLogo(ctx, logo, logoColor)
  return { placements, tags: [] }
}
