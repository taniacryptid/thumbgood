/**
 * Where a person's head sits in a speaker photo. "Snap to fit" uses this to
 * give every speaker the same face size and line their faces up, whatever
 * the crop of each photo.
 *
 * All values are fractions of the image: `top`, `eyes` and `chin` of its
 * height, `cx` and `width` of its width.
 */
export interface Framing {
  /** Top of the head, including hair. */
  top: number
  /** Eye line. */
  eyes: number
  /** Bottom of the chin (or beard). */
  chin: number
  /** Horizontal center of the face. */
  cx: number
  /** Width of the head, including hair. */
  width: number
}

/** A typical head-and-shoulders portrait, used when nothing better is known. */
export const PORTRAIT_FRAMING: Framing = {
  top: 0.08,
  eyes: 0.36,
  chin: 0.6,
  cx: 0.5,
  width: 0.42,
}

/** Matches the placeholder silhouette the preview draws for missing photos. */
export const PLACEHOLDER_FRAMING: Framing = {
  top: 0.1,
  eyes: 0.3,
  chin: 0.5,
  cx: 0.5,
  width: 0.44,
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

/**
 * Estimates the head from a cut-out's transparency: the silhouette's top is
 * the top of the head, and the head ends where the outline widens sharply
 * into the shoulders. Returns null when the image has no usable silhouette.
 */
export function estimateFraming(mask: HTMLCanvasElement): Framing | null {
  const { width: w, height: h } = mask
  const ctx = mask.getContext('2d', { willReadFrequently: true })
  if (!ctx || !w || !h) return null
  const { data } = ctx.getImageData(0, 0, w, h)
  const minRun = Math.max(2, w * 0.015)
  const step = Math.max(1, Math.round(h / 600))
  const rows: { y: number; l: number; r: number }[] = []
  for (let y = 0; y < h; y += step) {
    let l = -1
    let r = -1
    const row = y * w * 4
    for (let x = 0; x < w; x++) {
      if (data[row + x * 4 + 3] > 128) {
        if (l < 0) l = x
        r = x
      }
    }
    if (l >= 0 && r - l >= minRun) rows.push({ y, l, r })
  }
  if (rows.length < 8) return null

  const top = rows[0].y
  const bottom = rows[rows.length - 1].y
  const widths = rows.map((r) => r.r - r.l)
  const median = (a: number[]) => {
    const s = [...a].sort((x, y) => x - y)
    return s[Math.floor(s.length / 2)]
  }

  // The first row that is much wider than the head above it is the shoulders.
  let shoulder = rows.length
  const minDepth = top + (bottom - top) * 0.15
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].y < minDepth) continue
    if (widths[i] > 1.5 * median(widths.slice(0, i))) {
      shoulder = i
      break
    }
  }
  const head = rows.slice(0, shoulder)
  const headWidths = widths.slice(0, shoulder).sort((a, b) => a - b)
  const headW = headWidths[Math.floor(headWidths.length * 0.9)] ?? w * 0.4
  // The face is the lower part of the head, below most of the hair.
  const face = head.slice(Math.floor(head.length * 0.3))
  const cx = median(face.map((r) => (r.l + r.r) / 2))

  const shoulderY = rows[shoulder]?.y ?? bottom
  const chin = Math.min(top + headW * 1.3, shoulderY + headW * 0.25, bottom)
  const eyes = top + (chin - top) * 0.55
  return {
    top: top / h,
    eyes: eyes / h,
    chin: chin / h,
    cx: cx / w,
    width: clamp01(headW / w),
  }
}

/** Box in pixels. */
export interface PixelBox {
  x: number
  y: number
  w: number
  h: number
}

/**
 * Converts framing measured on a full image into framing for a crop of it,
 * such as a cut-out trimmed to its subject.
 */
export function cropFraming(
  f: Framing,
  full: { w: number; h: number },
  crop: PixelBox,
): Framing {
  const fy = (v: number) => (v * full.h - crop.y) / crop.h
  return {
    top: fy(f.top),
    eyes: fy(f.eyes),
    chin: fy(f.chin),
    cx: (f.cx * full.w - crop.x) / crop.w,
    width: (f.width * full.w) / crop.w,
  }
}
