import {
  PORTRAIT_FRAMING,
  cropFraming,
  estimateFraming,
  type Framing,
  type PixelBox,
} from './framing'
import type { PhotoAsset, PhotoMode, PhotoTone } from './state'

const MAX_SIDE = 1600

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

/** Decodes an image URL into a canvas no larger than 1600px on its long side. */
export async function imageUrlToCanvas(
  url: string,
  errorMessage = 'This image could not be read. Try a PNG or JPG.',
): Promise<HTMLCanvasElement> {
  const img = new Image()
  img.decoding = 'async'
  img.src = url
  await img.decode().catch(() => {
    throw new Error(errorMessage)
  })
  const k = Math.min(
    1,
    MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight),
  )
  const c = makeCanvas(img.naturalWidth * k, img.naturalHeight * k)
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, c.width, c.height)
  return c
}

/** Decodes an uploaded file into a canvas no larger than 1600px on its long side. */
export async function fileToCanvas(file: File): Promise<HTMLCanvasElement> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose an image file, such as a PNG or JPG.')
  }
  const url = URL.createObjectURL(file)
  try {
    return await imageUrlToCanvas(url)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** True when a meaningful share of the image is transparent, i.e. it is already a cut-out. */
export function hasTransparency(c: HTMLCanvasElement) {
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  const { data } = ctx.getImageData(0, 0, c.width, c.height)
  let clear = 0
  const step = 4 * 7
  let total = 0
  for (let i = 3; i < data.length; i += step) {
    total++
    if (data[i] < 200) clear++
  }
  return clear / total > 0.03
}

/** The smallest box holding every pixel more opaque than `threshold`. */
function opaqueBox(c: HTMLCanvasElement, threshold = 16): PixelBox | null {
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  const { width: w, height: h } = c
  const { data } = ctx.getImageData(0, 0, w, h)
  let x0 = w
  let y0 = h
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > threshold) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
}

/**
 * Crops away fully transparent margins so every cut-out sits on the same
 * baseline. Also returns where the crop sits in the original.
 */
export function trimTransparent(c: HTMLCanvasElement, threshold = 16) {
  const box = opaqueBox(c, threshold) ?? { x: 0, y: 0, w: c.width, h: c.height }
  if (box.w === c.width && box.h === c.height) return { canvas: c, box }
  const out = makeCanvas(box.w, box.h)
  out
    .getContext('2d')!
    .drawImage(c, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h)
  return { canvas: out, box }
}

/** For photos that keep their background: fade the edges so they blend into the artwork. */
export function featherEdges(src: HTMLCanvasElement) {
  const out = makeCanvas(src.width, src.height)
  const ctx = out.getContext('2d')!
  ctx.drawImage(src, 0, 0)
  ctx.globalCompositeOperation = 'destination-in'
  const { width: w, height: h } = out
  // Elliptical mask, kept solid toward the bottom edge.
  ctx.save()
  ctx.translate(w / 2, h * 0.62)
  ctx.scale(w / 2, h * 0.62)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, 'rgba(0,0,0,1)')
  g.addColorStop(0.62, 'rgba(0,0,0,1)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
  return out
}

/** Black-and-white version with a slight contrast lift, matching the reference photos. */
export function toMonochrome(src: HTMLCanvasElement) {
  const out = makeCanvas(src.width, src.height)
  const ctx = out.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(src, 0, 0)
  const img = ctx.getImageData(0, 0, out.width, out.height)
  const d = img.data
  const contrast = 1.1
  for (let i = 0; i < d.length; i += 4) {
    const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
    const v = Math.max(0, Math.min(255, (l - 128) * contrast + 128))
    d[i] = d[i + 1] = d[i + 2] = v
  }
  ctx.putImageData(img, 0, 0)
  return out
}

function buildDisplay(
  source: HTMLCanvasElement,
  cutout: HTMLCanvasElement | null,
  mode: PhotoMode,
) {
  if (mode === 'cutout' && cutout) {
    const mono = toMonochrome(cutout)
    return { color: cutout, mono, framed: { color: cutout, mono } }
  }
  // In a circle or tile the frame crops the photo, so it's shown as is,
  // without the faded edges (which would read as a dark blur there).
  const color = featherEdges(source)
  return {
    color,
    mono: toMonochrome(color),
    framed: { color: source, mono: toMonochrome(source) },
  }
}

/** Where the head sits in what the renderer draws, as fractions of it. */
export function displayFraming(asset: PhotoAsset): Framing {
  if (asset.mode === 'cutout' && asset.cutout && asset.cutoutBox) {
    return cropFraming(
      asset.framing,
      { w: asset.source.width, h: asset.source.height },
      asset.cutoutBox,
    )
  }
  return asset.framing
}

/**
 * Creates the asset for a new upload. Cut-outs are detected and trimmed
 * automatically. `framing` is a measured head position, as fractions of
 * `source`; without one, the head is estimated from the cut-out.
 */
export function createPhotoAsset(
  source: HTMLCanvasElement,
  teamId?: string,
  framing?: Framing,
): PhotoAsset {
  const uploadedCutout = hasTransparency(source)
  const trimmed = uploadedCutout ? trimTransparent(source) : null
  const cutout = trimmed?.canvas ?? null
  const mode: PhotoMode = cutout ? 'cutout' : 'original'
  return {
    source,
    cutout,
    cutoutFull: uploadedCutout ? source : null,
    cutoutBox: trimmed?.box ?? null,
    framing:
      framing ??
      (uploadedCutout ? estimateFraming(source) : null) ??
      PORTRAIT_FRAMING,
    framingMeasured: Boolean(framing),
    uploadedCutout,
    teamId,
    mode,
    status: 'ready',
    display: buildDisplay(source, cutout, mode),
  }
}

/** Scales a cut-out to the source's size so it lines up pixel for pixel. */
function matchSize(cut: HTMLCanvasElement, source: HTMLCanvasElement) {
  if (cut.width === source.width && cut.height === source.height) return cut
  const out = makeCanvas(source.width, source.height)
  const ctx = out.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(cut, 0, 0, out.width, out.height)
  return out
}

/** Stores a new cut-out, from background removal or the touch-up editor. */
export function withCutout(
  asset: PhotoAsset,
  cutout: HTMLCanvasElement,
): PhotoAsset {
  const full = matchSize(cutout, asset.source)
  const trimmed = trimTransparent(full)
  return {
    ...asset,
    cutout: trimmed.canvas,
    cutoutFull: full,
    cutoutBox: trimmed.box,
    // Measured team framing stays; estimates follow the new outline.
    framing: asset.framingMeasured
      ? asset.framing
      : (estimateFraming(full) ?? asset.framing),
    mode: 'cutout',
    status: 'ready',
    error: undefined,
    display: buildDisplay(asset.source, trimmed.canvas, 'cutout'),
  }
}

export function withMode(asset: PhotoAsset, mode: PhotoMode): PhotoAsset {
  if (mode === 'cutout' && !asset.cutout) return asset
  return {
    ...asset,
    mode,
    display: buildDisplay(asset.source, asset.cutout, mode),
  }
}

/**
 * The per-pixel brightness, contrast and saturation change for a tone (see
 * PhotoTone). Brightness shifts every channel, contrast scales around mid
 * gray, and saturation moves each pixel toward or away from its luminance.
 * Alpha is left alone, so cut-out edges stay as they are.
 */
export function toneData(d: Uint8ClampedArray, tone: PhotoTone) {
  const shift = (tone.brightness / 100) * 80
  const k = 1 + tone.contrast / 100
  const sat = 1 + tone.saturation / 100
  for (let i = 0; i < d.length; i += 4) {
    let r = (d[i] + shift - 128) * k + 128
    let g = (d[i + 1] + shift - 128) * k + 128
    let b = (d[i + 2] + shift - 128) * k + 128
    if (sat !== 1) {
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b
      r = l + (r - l) * sat
      g = l + (g - l) * sat
      b = l + (b - l) * sat
    }
    // Uint8ClampedArray rounds and clamps to 0–255.
    d[i] = r
    d[i + 1] = g
    d[i + 2] = b
  }
}

const toned = new WeakMap<
  HTMLCanvasElement,
  { key: string; out: HTMLCanvasElement }
>()

/**
 * A photo canvas with a tone applied. The result is cached per canvas (the
 * latest tone only), so every size and frame drawn with the same settings
 * reuses it, and a neutral tone returns the canvas itself.
 */
export function applyTone(src: HTMLCanvasElement, tone: PhotoTone) {
  if (!tone.brightness && !tone.contrast && !tone.saturation) return src
  const key = `${tone.brightness}|${tone.contrast}|${tone.saturation}`
  const hit = toned.get(src)
  if (hit && hit.key === key) return hit.out
  const out = makeCanvas(src.width, src.height)
  const ctx = out.getContext('2d', { willReadFrequently: true })
  if (!ctx || !out.width || !out.height) return src
  ctx.drawImage(src, 0, 0)
  const img = ctx.getImageData(0, 0, out.width, out.height)
  toneData(img.data, tone)
  ctx.putImageData(img, 0, 0)
  toned.set(src, { key, out })
  return out
}
