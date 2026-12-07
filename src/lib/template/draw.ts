/**
 * Drawing helpers: fonts, text fitting, rounded rectangles, and speaker
 * photo placement.
 */

import { CAP_HEIGHT } from '@/brand.config'
import { fontById } from '@/lib/brand/fonts'
import { PALETTE, contrast, getBrand, onBrandChange } from './brand'
import type { FormatSpec } from './formats'
import { PLACEHOLDER_FRAMING, type Framing } from './framing'
import { applyTone, displayFraming } from './photo'
import type { DesignState, PhotoAdjust, PhotoAsset, TagOffset } from './state'

/** A rectangle as [left, top, right, bottom]. */
export type Box = [number, number, number, number]

/*
 * The active brand's fonts, as canvas font families. Rebuilt when the brand
 * changes (see onBrandChange in brand.ts).
 */
export let FONT_SANS = ''
export let FONT_MONO = ''
/** The label at the top of the artwork. */
export let FONT_LABEL = ''
export let LABEL_WEIGHT = 700
/** The big headline. */
export let FONT_DISPLAY = ''
export let DISPLAY_WEIGHT = 900

/** Fonts the canvas needs before it can draw text correctly. */
export const CANVAS_FONTS: string[] = []

const family = (id: string, fallback: string) =>
  `"${fontById(id)?.family ?? 'Inter'}", ${fallback}`

onBrandChange(() => {
  const fonts = getBrand().fonts
  FONT_SANS = family(fonts.sans, 'system-ui, sans-serif')
  FONT_MONO = family(fonts.mono, 'ui-monospace, monospace')
  FONT_LABEL = family(fonts.label, FONT_SANS)
  LABEL_WEIGHT = fontById(fonts.label)?.bold ?? 700
  FONT_DISPLAY = family(fonts.display, FONT_SANS)
  DISPLAY_WEIGHT = fontById(fonts.display)?.bold ?? 900
  CANVAS_FONTS.splice(
    0,
    CANVAS_FONTS.length,
    `${DISPLAY_WEIGHT} 40px ${FONT_DISPLAY}`,
    `${LABEL_WEIGHT} 40px ${FONT_LABEL}`,
    `500 40px ${FONT_LABEL}`,
    `600 40px ${FONT_SANS}`,
    `400 40px ${FONT_SANS}`,
    `500 40px ${FONT_SANS}`,
    `400 40px ${FONT_MONO}`,
    `500 40px ${FONT_MONO}`,
    `600 40px ${FONT_MONO}`,
  )
})

export interface SpeakerHit {
  id: string
  x: number
  y: number
  w: number
  h: number
}

export interface RenderResult {
  speakers: SpeakerHit[]
  /** Name tag areas, which sit above the photos. */
  tags: SpeakerHit[]
}

export interface RenderOptions {
  /** Output pixels per format pixel. */
  scale: number
  photos: Record<string, PhotoAsset | undefined>
  /** Preview-only helpers: placeholder silhouettes and a drag outline. */
  preview?: boolean
  activeSpeakerId?: string | null
  /** Preview only: outline this speaker's name tag (hovered or dragged). */
  activeTagId?: string | null
  /** 2026: point in the gradient's animation loop, in radians. Defaults to 0. */
  t?: number
  /** 2026: an animation frame, drawn without caching the gradient. */
  live?: boolean
  /**
   * 2026: the frame the text color is chosen for. Defaults to `t`. Animation
   * frames pass the paused frame so the text color doesn't flicker.
   */
  toneT?: number
}

/** The sans font's cap height, in em. */
export const CAP = CAP_HEIGHT

/* ---------- Small helpers ---------- */

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

export function setLetterSpacing(ctx: CanvasRenderingContext2D, px: number) {
  if ('letterSpacing' in ctx) {
    ;(
      ctx as CanvasRenderingContext2D & { letterSpacing: string }
    ).letterSpacing = `${px}px`
  }
}

export function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
): string[] {
  const out: string[] = []
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean)
    if (!words.length) continue
    let line = ''
    for (const word of words) {
      const test = line ? `${line} ${word}` : word
      if (line && ctx.measureText(test).width > maxW) {
        out.push(line)
        line = word
      } else {
        line = test
      }
    }
    out.push(line)
  }
  return out
}

/** Where a layout spreads its speakers. */
export interface SpeakerBand {
  left: number
  right: number
  /** Default photo height, bottom-aligned to the canvas. */
  photoHeight: number
  /** Snap to fit: the largest face, from eye line to chin. */
  faceHeight: number
  /** Widest a photo may be, as a multiple of its slot. Defaults to 1.12. */
  widthFit?: number
}

export interface SpeakerPlacement {
  id: string
  /** Center of the face (snapped) or photo, where the name tag centers. */
  cx: number
  slotW: number
  rect: { x: number; y: number; w: number; h: number }
  image: HTMLCanvasElement | null
  flip: boolean
  /**
   * How far the chin moved from its usual spot because of photo nudges, so
   * the name tag can move with the person.
   */
  followY: number
  /**
   * Snap to fit: when the photo stops above this line, its bottom rows are
   * stretched down to it, so a photo cropped close under the chin still
   * reaches the bottom edge.
   */
  extendTo?: number
  /** Circles and Tiles: the frame the photo is drawn in. */
  frame?: PhotoFrame
  /** Framed photos: where the name tag's middle sits, on the frame's edge. */
  tagCenterY?: number
  /** Drawing order: higher is drawn later, in front of its neighbors. */
  z: number
  /** No photo, shown as a question mark in its frame. */
  mystery: boolean
}

/** A circle or a rounded tile that a headshot is drawn in. */
export interface PhotoFrame {
  shape: 'circle' | 'tile'
  cx: number
  cy: number
  /** Diameter, or the tile's side. */
  d: number
  /** Circles: the ring color. Tiles: the tile color. */
  color: string
  /** Circles: let a cut-out's head rise out of the top of the circle. */
  popOut: boolean
}

/** What a layout drew: the photo placements and the name tag areas. */
export interface Drawn {
  placements: SpeakerPlacement[]
  tags: SpeakerHit[]
}

export interface SnapOptions {
  /** Text and logo areas the faces and shoulders should stay clear of. */
  keepClear: Box[]
  /** Space kept around faces, in format pixels. */
  gap: number
  /** Lowest the chins may sit, so name tags don't cover faces. */
  chinMax: number
  /** Height of a name tag, which overlaps the bottom of a frame. */
  tagH?: number
  /** Circles and Spotlight guests: the ring color. */
  ring?: string
  /** Tiles: the colors the tiles take in turn. */
  tileColors?: string[]
}

export interface SpeakerItem {
  id: string
  image: HTMLCanvasElement | null
  /** What circles and tiles draw: the photo without faded edges. */
  framedImage: HTMLCanvasElement | null
  iw: number
  ih: number
  framing: Framing
  flip: boolean
  /** Whether the image is a cut-out on a transparent background. */
  cutout: boolean
  mystery: boolean
}

interface Snapped {
  cx: number
  /** Where the photo's face center sits, as a fraction of its width. */
  fx: number
  y: number
  w: number
  h: number
  head: Box
}

/** How far a photo may be extended below its crop, as a share of the face. */
const MAX_EXTEND = 0.75

/**
 * The face size for each speaker count, as a share of the layout's
 * `faceHeight` (which is the size for two speakers). One speaker gets a
 * larger headshot and bigger groups a deliberately smaller one, so the
 * default needs no resizing.
 */
export const FACE_BY_COUNT = [1.25, 1, 0.88, 0.78]

export const faceFor = (L: SpeakerBand, n: number) =>
  L.faceHeight * FACE_BY_COUNT[Math.max(0, Math.min(3, n - 1))]

const overlaps = (a: Box, b: Box) =>
  a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

/** How a row of cut-outs is spread: where each face goes and how big. */
interface SnapRow {
  centers: number[]
  /** Face size multipliers, per speaker. */
  sizes: number[]
  /** The largest face. */
  maxFace: number
  /**
   * How far neighbors' heads (hair included) may overlap, as a share of the
   * narrower head, so groups stay large instead of shrinking to fit.
   */
  overlap: number
  /** Let photos run off the side of the canvas (Spotlight). */
  bleed: boolean
}

/**
 * Snap to fit. Every speaker gets the same face size (eye line to chin), the
 * faces line up on one chin line, and every photo still reaches the bottom
 * edge. The face size is the row's `maxFace`, or as much of it as fits
 * below the text and logo and without neighbors' heads touching, so longer
 * text gives smaller photos.
 */
function snapSpeakers(
  f: FormatSpec,
  items: SpeakerItem[],
  row: SnapRow,
  { keepClear, gap, chinMax }: SnapOptions,
): Snapped[] {
  const layoutAt = (face: number): Snapped[] => {
    const scales = items.map(
      (it, i) =>
        (face * row.sizes[i]) /
        Math.max(1, (it.framing.chin - it.framing.eyes) * it.ih),
    )
    // Line the chins up just above the name tags. A photo cropped too close
    // under the chin to reach the bottom edge from there is extended down
    // (see `extendTo`), up to a limit; past it, the chins sit lower.
    const below = Math.min(
      ...items.map((it, i) => (1 - it.framing.chin) * it.ih * scales[i]),
    )
    const chinY = Math.min(chinMax, f.h - below + face * MAX_EXTEND)
    return items.map((it, i) => {
      const k = scales[i]
      const w = it.iw * k
      const h = it.ih * k
      const fr = it.framing
      const cx = row.centers[i]
      const y = chinY - fr.chin * h
      const half = (fr.width * w) / 2
      return {
        cx,
        fx: it.flip ? 1 - fr.cx : fr.cx,
        y,
        w,
        h,
        head: [cx - half, y + fr.top * h, cx + half, y + fr.chin * h],
      }
    })
  }

  const fitsAt = (face: number) => {
    const placed = layoutAt(face)
    const order = placed
      .map((_, i) => i)
      .sort((a, b) => placed[a].cx - placed[b].cx)
    return placed.every((p, i) => {
      const [x0, y0, x1, chin] = p.head
      if (y0 < gap) return false
      if (row.bleed) {
        if (p.cx < gap || p.cx > f.w - gap) return false
      } else if (x0 < gap / 2 || x1 > f.w - gap / 2) return false
      const at = order.indexOf(i)
      const j = order[at + 1]
      if (j !== undefined) {
        const [a0, , a1] = p.head
        const [b0, , b1] = placed[j].head
        const allowed =
          row.overlap > 0 ? row.overlap * Math.min(a1 - a0, b1 - b0) : -gap / 2
        if (a1 - b0 > allowed) return false
      }
      // Shoulders spread wider than the head below the chin.
      const spread = (x1 - x0) * 0.25
      const head: Box = [x0 - gap, y0 - gap, x1 + gap, chin]
      const body: Box = [x0 - spread - gap, chin, x1 + spread + gap, f.h]
      return keepClear.every((b) => !overlaps(head, b) && !overlaps(body, b))
    })
  }

  const max = row.maxFace
  let lo = max * 0.4
  let hi = max
  if (fitsAt(hi)) return layoutAt(hi)
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2
    if (fitsAt(mid)) lo = mid
    else hi = mid
  }
  return layoutAt(lo)
}

/** Whether a band sits beside the text, rather than under it. */
const besideText = (f: FormatSpec, L: SpeakerBand) => L.left > f.w * 0.3

/** Lineup: evenly spread. One speaker in a band beside the text moves out. */
function lineupRow(f: FormatSpec, L: SpeakerBand, n: number): SnapRow {
  const slotW = (L.right - L.left) / n
  const centers =
    n === 1 && besideText(f, L)
      ? [L.left + (L.right - L.left) * 0.58]
      : Array.from({ length: n }, (_, i) => L.left + slotW * (i + 0.5))
  return {
    centers,
    sizes: centers.map(() => 1),
    maxFace: faceFor(L, n),
    overlap: 0.15,
    bleed: false,
  }
}

/** Group: a tighter cluster with the middle speakers a little larger. */
function groupRow(L: SpeakerBand, n: number): SnapRow {
  const bandW = L.right - L.left
  const w = bandW * (n >= 3 ? 0.9 : 0.74)
  const left = L.left + (bandW - w) / 2
  const centers = Array.from(
    { length: n },
    (_, i) => left + (w / n) * (i + 0.5),
  )
  const mid = (n - 1) / 2
  const sizes = centers.map((_, i) =>
    n < 3 ? 1 : Math.abs(i - mid) < 1 ? 1.08 : 0.94,
  )
  return {
    centers,
    sizes,
    maxFace: faceFor(L, n),
    overlap: 0.3,
    bleed: false,
  }
}

/** Middle speakers are drawn last, so they sit in front. */
const centerFirstZ = (n: number, i: number) => -Math.abs(i - (n - 1) / 2)

/** Places a snapped cut-out with its nudges, keeping it on the bottom edge. */
function withNudge(
  f: FormatSpec,
  it: SpeakerItem,
  p: Snapped,
  adj: PhotoAdjust,
  slotW: number,
  z: number,
): SpeakerPlacement {
  // Nudges zoom around the face, keeping the photo on the bottom edge.
  const w = p.w * adj.scale
  const h = p.h * adj.scale
  const cx = p.cx + adj.x
  const y = f.h - (f.h - p.y) * adj.scale + adj.y
  const chin = it.framing.chin
  return {
    id: it.id,
    cx,
    slotW,
    rect: { x: cx - p.fx * w, y, w, h },
    image: it.image,
    flip: it.flip,
    followY: y + chin * h - (p.y + chin * p.h),
    extendTo: f.h,
    z,
    mystery: false,
  }
}

/**
 * Where a photo sits inside a circle or tile: the face centered, eyes a
 * little above the middle, at a size that leaves room for hair and
 * shoulders. A photo that isn't a cut-out is enlarged to cover the frame.
 */
function inFrame(
  it: SpeakerItem,
  frame: PhotoFrame,
  slotW: number,
  z: number,
): SpeakerPlacement {
  const { cx, cy, d } = frame
  const fr = it.framing
  const faceH = Math.max(1, (fr.chin - fr.eyes) * it.ih)
  // A cut-out that rises out of its circle is shown larger and higher.
  const pop = frame.popOut && it.cutout
  let k = (d * (pop ? 0.36 : frame.shape === 'circle' ? 0.3 : 0.28)) / faceH
  if (!it.cutout) k = Math.max(k, d / it.iw, d / it.ih)
  const w = it.iw * k
  const h = it.ih * k
  const fx = it.flip ? 1 - fr.cx : fr.cx
  let x = cx - fx * w
  let y = cy - d * (pop ? 0.1 : 0.04) - fr.eyes * h
  if (!it.cutout) {
    // Cover the frame: no gaps at the edges.
    x = Math.min(cx - d / 2, Math.max(cx + d / 2 - w, x))
    y = Math.min(cy - d / 2, Math.max(cy + d / 2 - h, y))
  }
  return {
    id: it.id,
    cx,
    slotW,
    rect: { x, y, w, h },
    // No faded edges in a frame: they'd show as a dark blur inside it.
    image: it.framedImage ?? it.image,
    flip: it.flip,
    followY: 0,
    extendTo: it.cutout ? cy + d / 2 : undefined,
    frame,
    tagCenterY: cy + d / 2,
    z,
    mystery: it.mystery && !it.image,
  }
}

/** The free area below the text and logo, within a band. */
function freeArea(
  f: FormatSpec,
  L: SpeakerBand,
  { keepClear, gap, tagH = 0 }: SnapOptions,
) {
  const x0 = Math.max(L.left, gap)
  const x1 = Math.min(L.right, f.w - gap)
  let top = gap
  for (const b of keepClear) {
    if (b[0] < x1 && b[2] > x0) top = Math.max(top, b[3] + gap)
  }
  const bottom = f.h - gap * 1.1 - tagH / 2
  return { x0, x1, top, bottom }
}

/**
 * Circles and Tiles: frames in one row, or two rows when that makes them
 * larger, centered in the space below the text. Circles in one row are
 * staggered up and down, like the guest showcase artwork.
 */
function placeFramed(
  f: FormatSpec,
  L: SpeakerBand,
  s: DesignState,
  items: SpeakerItem[],
  opts: SnapOptions,
): SpeakerPlacement[] {
  const n = items.length
  const shape = s.headshots === 'tiles' ? 'tile' : 'circle'
  const area = freeArea(f, L, opts)
  const W = area.x1 - area.x0
  const H = Math.max(0, area.bottom - area.top)
  const maxD = faceFor(L, n) * (shape === 'circle' ? 2.3 : 2.1)
  const gapK = shape === 'circle' ? 0.14 : 0.1
  let best = { rows: 1, cols: n, d: 0, stagger: 0 }
  for (let rows = 1; rows <= Math.min(2, n); rows++) {
    const cols = Math.ceil(n / rows)
    const stagger = shape === 'circle' && rows === 1 && n >= 3 ? 0.14 : 0
    const dw = W / (cols + gapK * (cols - 1))
    const dh = H / (rows + gapK * (rows - 1) + stagger)
    const d = Math.min(maxD, dw, dh)
    if (d > best.d * 1.04) best = { rows, cols, d, stagger }
  }
  const { rows, cols, d, stagger } = best
  // Grids keep the same gap both ways; a single row can spread out a little.
  const step =
    rows > 1 ? d * (1 + gapK) : Math.min(W / cols, d * (1 + gapK) * 1.25)
  const blockH = d * (rows + gapK * (rows - 1) + stagger)
  const top = area.top + Math.max(0, H - blockH) * 0.55
  const tileColors = opts.tileColors?.length ? opts.tileColors : ['#10ddc4']
  return items.map((it, i) => {
    const r = Math.floor(i / cols)
    const inRow = r === rows - 1 ? n - cols * (rows - 1) : cols
    const c = i - r * cols
    const rowLeft = area.x0 + (W - step * inRow) / 2
    let cx = rowLeft + step * (c + 0.5)
    let cy = top + d * stagger + d / 2 + r * d * (1 + gapK)
    if (stagger && i % 2 === 1) cy -= d * stagger
    const adj = s.speakers[i].adjust[f.key]
    cx += adj.x
    cy += adj.y
    const frame: PhotoFrame = {
      shape,
      cx,
      cy,
      d: d * adj.scale,
      color:
        shape === 'tile'
          ? tileColors[i % tileColors.length]
          : (opts.ring ?? '#10ddc4'),
      popOut: shape === 'circle' && s.popOut,
    }
    return inFrame(it, frame, d * 1.1, 0)
  })
}

/**
 * Spotlight: the first speaker as a large cut-out running off the side, and
 * the others in small circles beside them, on the bottom.
 */
function placeSpotlight(
  f: FormatSpec,
  L: SpeakerBand,
  s: DesignState,
  items: SpeakerItem[],
  opts: SnapOptions,
): SpeakerPlacement[] {
  const bandW = L.right - L.left
  const beside = besideText(f, L)
  const heroCx = beside ? L.right - bandW * 0.3 : L.left + bandW * 0.7
  const [hero, ...guests] = items
  const [snapped] = snapSpeakers(
    f,
    [hero],
    {
      centers: [heroCx],
      sizes: [1],
      maxFace: L.faceHeight * 1.35,
      overlap: 0,
      bleed: true,
    },
    opts,
  )
  const out = [
    withNudge(f, hero, snapped, s.speakers[0].adjust[f.key], bandW * 0.6, 1),
  ]
  if (!guests.length) return out

  // Guests sit in a row on the bottom, clear of the hero's head.
  const area = freeArea(f, L, opts)
  const x1 = snapped.head[0] - opts.gap
  const W = Math.max(0, x1 - area.x0)
  const m = guests.length
  let d = Math.min(
    faceFor(L, 2) * 1.25,
    W / (m + 0.18 * (m - 1)),
    area.bottom - area.top,
  )
  const cy = () => area.bottom - d / 2
  // Shrink until the circles clear the text.
  for (let i = 0; i < 12; i++) {
    const box: Box = [area.x0, cy() - d / 2, x1, cy() + d / 2]
    if (!opts.keepClear.some((b) => overlaps(box, b))) break
    d *= 0.92
  }
  const step = d * 1.18
  const left = x1 - step * m
  guests.forEach((it, g) => {
    const i = g + 1
    const adj = s.speakers[i].adjust[f.key]
    const frame: PhotoFrame = {
      shape: 'circle',
      cx: left + step * (g + 0.5) + adj.x,
      cy: cy() + adj.y,
      d: d * adj.scale,
      color: opts.ring ?? '#10ddc4',
      popOut: false,
    }
    out.push(inFrame(it, frame, d * 1.1, 2))
  })
  return out
}

export function placeSpeakers(
  f: FormatSpec,
  L: SpeakerBand,
  s: DesignState,
  photos: RenderOptions['photos'],
  snap: SnapOptions,
): SpeakerPlacement[] {
  const n = s.speakers.length
  if (!n) return []
  const slotW = (L.right - L.left) / n
  const items = speakerItems(s, photos)

  const style = s.headshots ?? 'lineup'
  if (style === 'circles' || style === 'tiles') {
    return placeFramed(f, L, s, items, snap)
  }
  if (style === 'spotlight') return placeSpotlight(f, L, s, items, snap)

  if (s.snap) {
    const row = style === 'group' ? groupRow(L, n) : lineupRow(f, L, n)
    const snapped = snapSpeakers(f, items, row, snap)
    return items.map((it, i) =>
      withNudge(
        f,
        it,
        snapped[i],
        s.speakers[i].adjust[f.key],
        slotW,
        style === 'group' ? centerFirstZ(n, i) : 0,
      ),
    )
  }

  return items.map((it, i) => {
    const adj = s.speakers[i].adjust[f.key]
    const cx = L.left + slotW * (i + 0.5) + adj.x
    const maxW = slotW * (L.widthFit ?? 1.12)
    const fit0 = Math.min(L.photoHeight / it.ih, maxW / it.iw)
    const w = it.iw * fit0 * adj.scale
    const h = it.ih * fit0 * adj.scale
    const y = f.h - h + adj.y
    const h0 = it.ih * fit0
    const chin = it.framing.chin
    return {
      id: it.id,
      cx,
      slotW,
      rect: { x: cx - w / 2, y, w, h },
      image: it.image,
      flip: it.flip,
      followY: y + chin * h - (f.h - h0 + chin * h0),
      z: 0,
      mystery: false,
    }
  })
}

/** Each speaker's photo as the layouts draw it, with its framing. */
export function speakerItems(
  s: DesignState,
  photos: RenderOptions['photos'],
): SpeakerItem[] {
  return s.speakers.map((sp) => {
    const photo = photos[sp.id]
    // The speaker's brightness, contrast and saturation, applied (and
    // cached) per canvas.
    const tone = sp.tone
    const image = photo
      ? applyTone(
          s.blackAndWhite ? photo.display.mono : photo.display.color,
          tone,
        )
      : null
    const framed = photo?.display.framed
    return {
      id: sp.id,
      image,
      framedImage: framed
        ? applyTone(s.blackAndWhite ? framed.mono : framed.color, tone)
        : null,
      // Placeholder proportions match a head-and-shoulders cut-out.
      iw: image ? image.width : 0.92,
      ih: image ? image.height : 1,
      framing: photo ? displayFraming(photo) : PLACEHOLDER_FRAMING,
      flip: sp.flip,
      cutout: Boolean(photo && photo.mode === 'cutout' && photo.cutout),
      mystery: sp.mystery,
    }
  })
}

/**
 * Where a name tag goes: centered under the face and resting on `bottom`,
 * moved along with the photo and by the speaker's own tag offset, and kept
 * `margin` inside the canvas.
 */
export function placeTag(
  f: FormatSpec,
  p: SpeakerPlacement,
  offset: TagOffset,
  w: number,
  h: number,
  bottom: number,
  margin: number,
) {
  const x = p.cx - w / 2 + offset.x
  // Framed photos: the tag sits across the bottom of the frame.
  const y =
    p.tagCenterY !== undefined
      ? p.tagCenterY - h / 2 + offset.y
      : bottom - h + p.followY + offset.y
  return {
    x: Math.max(margin, Math.min(f.w - margin - w, x)),
    y: Math.max(margin, Math.min(f.h - margin - h, y)),
  }
}

/** The dashed preview outline for the hovered or dragged photo or tag. */
export function drawActiveOutline(
  ctx: CanvasRenderingContext2D,
  f: FormatSpec,
  r: SpeakerHit,
  pad = 0,
) {
  ctx.save()
  ctx.setLineDash([14, 10])
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'
  const x = r.x - pad
  const y = r.y - pad
  ctx.strokeRect(x, y, r.w + pad * 2, Math.min(r.h + pad * 2, f.h - y - 2))
  ctx.restore()
}

export function drawPlaceholder(
  ctx: CanvasRenderingContext2D,
  rect: SpeakerPlacement['rect'],
) {
  const { x, y, w, h } = rect
  const headR = w * 0.22
  const headCx = x + w / 2
  const headCy = y + h * 0.3
  ctx.save()
  ctx.beginPath()
  ctx.arc(headCx, headCy, headR, 0, Math.PI * 2)
  ctx.moveTo(x + w * 0.04, y + h + 2)
  ctx.bezierCurveTo(
    x + w * 0.04,
    y + h * 0.66,
    x + w * 0.24,
    y + h * 0.58,
    headCx,
    y + h * 0.58,
  )
  ctx.bezierCurveTo(
    x + w * 0.76,
    y + h * 0.58,
    x + w * 0.96,
    y + h * 0.66,
    x + w * 0.96,
    y + h + 2,
  )
  ctx.closePath()
  ctx.fillStyle = 'rgba(255,255,255,0.07)'
  ctx.fill()
  ctx.setLineDash([10, 10])
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.textAlign = 'center'
  ctx.font = `500 ${Math.max(18, w * 0.05)}px ${FONT_MONO}`
  setLetterSpacing(ctx, 2)
  ctx.fillText('ADD PHOTO', headCx, headCy + headR + h * 0.12)
  setLetterSpacing(ctx, 0)
  ctx.restore()
}

const strips = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()

/** The photo's bottom rows, softened sideways so stretching them leaves no streaks. */
function bottomStrip(image: HTMLCanvasElement) {
  let strip = strips.get(image)
  if (!strip) {
    const rows = Math.min(4, image.height)
    strip = document.createElement('canvas')
    strip.width = Math.max(1, Math.round(image.width / 16))
    strip.height = 1
    const sctx = strip.getContext('2d')!
    sctx.imageSmoothingQuality = 'high'
    sctx.drawImage(
      image,
      0,
      image.height - rows,
      image.width,
      rows,
      0,
      0,
      strip.width,
      1,
    )
    strips.set(image, strip)
  }
  return strip
}

/** Draws the photo, flipped if needed, and its extension down. */
export function drawPhoto(ctx: CanvasRenderingContext2D, p: SpeakerPlacement) {
  if (!p.image) return
  const { x, y, w, h } = p.rect
  ctx.save()
  if (p.flip) {
    ctx.translate(x + w / 2, 0)
    ctx.scale(-1, 1)
    ctx.translate(-(x + w / 2), 0)
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(p.image, x, y, w, h)
  const gap = (p.extendTo ?? 0) - (y + h)
  if (gap > 0.5) {
    // Continue the shoulders straight down from the photo's last rows.
    ctx.drawImage(bottomStrip(p.image), x, y + h - 1, w, gap + 1)
  }
  ctx.restore()
}

function framePath(ctx: CanvasRenderingContext2D, fr: PhotoFrame) {
  ctx.beginPath()
  if (fr.shape === 'circle') {
    ctx.arc(fr.cx, fr.cy, fr.d / 2, 0, Math.PI * 2)
  } else {
    roundRect(ctx, fr.cx - fr.d / 2, fr.cy - fr.d / 2, fr.d, fr.d, fr.d * 0.14)
  }
}

/** Off-black or white, whichever reads better on the color. */
const inkOn = (hex: string) =>
  contrast(hex, PALETTE.black) >= contrast(hex, PALETTE.white)
    ? PALETTE.black
    : PALETTE.white

/**
 * A circle (dark, with a glowing ring in the ring color) or a tile (in its
 * color), with the headshot inside. A cut-out in a circle can rise out of
 * its top.
 */
function drawFramed(
  ctx: CanvasRenderingContext2D,
  p: SpeakerPlacement,
  fr: PhotoFrame,
  preview: boolean,
) {
  const show = p.image || p.mystery
  if (!show && !preview) return
  // Canvas blur ignores the transform, so scale it by hand.
  const scale = ctx.getTransform().a || 1
  const r = fr.d / 2
  ctx.save()
  framePath(ctx, fr)
  if (!show) {
    ctx.fillStyle = 'rgba(255,255,255,0.07)'
    ctx.fill()
    ctx.setLineDash([10, 10])
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = 'rgba(255,255,255,0.6)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `500 ${Math.max(14, fr.d * 0.07)}px ${FONT_MONO}`
    setLetterSpacing(ctx, 2)
    ctx.fillText('ADD PHOTO', fr.cx, fr.cy)
    setLetterSpacing(ctx, 0)
    ctx.restore()
    return
  }
  if (fr.shape === 'circle') {
    const g = ctx.createLinearGradient(0, fr.cy - r, 0, fr.cy + r)
    g.addColorStop(0, PALETTE.black)
    g.addColorStop(1, PALETTE.ink)
    ctx.fillStyle = g
    ctx.shadowColor = fr.color
    ctx.shadowBlur = fr.d * 0.1 * scale
  } else {
    ctx.fillStyle = fr.color
    ctx.shadowColor = 'rgba(0,0,0,0.28)'
    ctx.shadowBlur = fr.d * 0.08 * scale
    ctx.shadowOffsetY = fr.d * 0.02 * scale
  }
  ctx.fill()
  ctx.restore()

  ctx.save()
  framePath(ctx, fr)
  ctx.clip()
  if (p.image) drawPhoto(ctx, p)
  else {
    ctx.fillStyle = fr.shape === 'circle' ? PALETTE.white : inkOn(fr.color)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.font = `600 ${fr.d * 0.5}px ${FONT_SANS}`
    ctx.fillText('?', fr.cx, fr.cy + fr.d * 0.5 * CAP * 0.5)
  }
  ctx.restore()

  if (fr.shape === 'circle') {
    ctx.save()
    framePath(ctx, fr)
    ctx.lineWidth = fr.d * 0.024
    ctx.strokeStyle = fr.color
    ctx.stroke()
    ctx.restore()
    if (fr.popOut && p.image && p.extendTo !== undefined) {
      // The head over the top of the ring: the photo above the middle.
      ctx.save()
      ctx.beginPath()
      ctx.rect(fr.cx - fr.d * 0.75, p.rect.y - 1, fr.d * 1.5, fr.cy - p.rect.y)
      ctx.clip()
      drawPhoto(ctx, p)
      ctx.restore()
    }
  }
}

export function drawSpeakerPhotos(
  ctx: CanvasRenderingContext2D,
  placements: SpeakerPlacement[],
  preview: boolean,
) {
  for (const p of byDrawOrder(placements)) {
    if (p.frame) drawFramed(ctx, p, p.frame, preview)
    else if (p.image) drawPhoto(ctx, p)
    else if (preview) drawPlaceholder(ctx, p.rect)
  }
}

/** Placements in the order they're drawn, back to front. */
export const byDrawOrder = <T extends { z: number }>(items: T[]) =>
  items
    .map((p, i) => ({ p, i }))
    .sort((a, b) => a.p.z - b.p.z || a.i - b.i)
    .map(({ p }) => p)
