/**
 * Image downloads that fit a file size limit. Some upload forms only accept
 * images under 2 MB or 5 MB, and grain makes the larger PNGs heavier than
 * that. A PNG is kept when it already fits; otherwise the image is saved as a
 * JPEG at the highest quality that fits, at full size whenever possible.
 */

import { APP } from '@/app.config'

export type SizeLimit = 'none' | '5mb' | '2mb'

export const SIZE_LIMITS: { value: SizeLimit; label: string; hint: string }[] =
  [
    { value: 'none', label: 'No limit', hint: 'Lossless PNG' },
    {
      value: '5mb',
      label: 'Under 5 MB',
      hint: 'PNG if it fits, otherwise a high-quality JPEG',
    },
    {
      value: '2mb',
      label: 'Under 2 MB',
      hint: 'PNG if it fits, otherwise a high-quality JPEG',
    },
  ]

/**
 * Limits in bytes. Decimal megabytes are the stricter reading (2,000,000
 * bytes is under both 2 MB and 2 MiB), so files pass either kind of check.
 */
export const SIZE_LIMIT_BYTES: Record<SizeLimit, number | null> = {
  none: null,
  '5mb': 5_000_000,
  '2mb': 2_000_000,
}

export const isSizeLimit = (v: unknown): v is SizeLimit =>
  v === 'none' || v === '5mb' || v === '2mb'

const STORAGE_KEY = `${APP.storagePrefix}:size-limit`

/** The saved limit. Call from an effect, since pages render on the server first. */
export function loadSizeLimit(): SizeLimit {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return isSizeLimit(v) ? v : 'none'
  } catch {
    return 'none'
  }
}

export function saveSizeLimit(limit: SizeLimit) {
  try {
    localStorage.setItem(STORAGE_KEY, limit)
  } catch {
    // Private mode or storage full: the choice lasts for this session only.
  }
}

export type ImageType = 'image/png' | 'image/jpeg'

/** Encodes the artwork as `type` at `quality` (JPEG only), scaled by `scale`. */
export type Encoder = (
  type: ImageType,
  quality: number,
  scale: number,
) => Promise<Blob>

export interface FittedImage {
  blob: Blob
  type: ImageType
  ext: 'png' | 'jpg'
  /** JPEG quality used, 0 to 1. */
  quality: number
  /** 1 at full size; below 1 only when no JPEG quality fit at full size. */
  scale: number
  /** True when even the smallest attempt is over the limit. */
  over: boolean
}

/** Highest JPEG quality tried; above this, files grow fast for no visible gain. */
export const MAX_QUALITY = 0.95
/** Lowest JPEG quality tried before the image is made smaller instead. */
export const MIN_QUALITY = 0.6
/** Sizes tried, in order, when no quality fits at full size. */
export const FALLBACK_SCALES = [1, 0.85, 0.7, 0.55, 0.4]
const SEARCH_STEPS = 6

/**
 * Finds the best image under `limit` bytes: the PNG if it fits, else the
 * highest-quality JPEG that fits at full size (binary search on quality),
 * else the same at smaller sizes. With no limit, returns the PNG.
 */
export async function fitToLimit(
  encode: Encoder,
  limit: number | null,
): Promise<FittedImage> {
  const png = await encode('image/png', 1, 1)
  const pngResult: FittedImage = {
    blob: png,
    type: 'image/png',
    ext: 'png',
    quality: 1,
    scale: 1,
    over: false,
  }
  if (limit === null || png.size <= limit) return pngResult

  const jpeg = (blob: Blob, quality: number, scale: number): FittedImage => ({
    blob,
    type: 'image/jpeg',
    ext: 'jpg',
    quality,
    scale,
    over: blob.size > limit,
  })

  let smallest: FittedImage | null = null
  for (const scale of FALLBACK_SCALES) {
    const best = await encode('image/jpeg', MAX_QUALITY, scale)
    if (best.size <= limit) return jpeg(best, MAX_QUALITY, scale)

    const worst = await encode('image/jpeg', MIN_QUALITY, scale)
    if (worst.size > limit) {
      smallest = jpeg(worst, MIN_QUALITY, scale)
      continue
    }

    // `lo` always fits and `hi` never does.
    let lo = { q: MIN_QUALITY, blob: worst }
    let hi = MAX_QUALITY
    for (let i = 0; i < SEARCH_STEPS; i++) {
      const q = Math.round(((lo.q + hi) / 2) * 1000) / 1000
      const blob = await encode('image/jpeg', q, scale)
      if (blob.size <= limit) lo = { q, blob }
      else hi = q
    }
    return jpeg(lo.blob, lo.q, scale)
  }
  return smallest ?? pngResult
}

/** Encodes a canvas, drawing it smaller first when `scale` is below 1. */
export function canvasEncoder(canvas: HTMLCanvasElement): Encoder {
  const scaled = new Map<number, HTMLCanvasElement>()
  const at = (scale: number) => {
    if (scale >= 1) return canvas
    let c = scaled.get(scale)
    if (!c) {
      c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(canvas.width * scale))
      c.height = Math.max(1, Math.round(canvas.height * scale))
      const ctx = c.getContext('2d')
      if (!ctx) throw new Error('Canvas is not available in this browser.')
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(canvas, 0, 0, c.width, c.height)
      scaled.set(scale, c)
    }
    return c
  }
  return (type, quality, scale) =>
    new Promise((resolve, reject) => {
      at(scale).toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(new Error('The image could not be created.')),
        type,
        type === 'image/jpeg' ? quality : undefined,
      )
    })
}

/**
 * "1.4 MB" or "860 KB", in decimal units to match the limits. Rounds down so
 * a file just under a limit never reads as the limit itself.
 */
export function formatBytes(bytes: number) {
  if (bytes >= 1_000_000)
    return `${(Math.floor(bytes / 100_000) / 10).toFixed(1)} MB`
  return `${Math.max(1, Math.floor(bytes / 1000))} KB`
}
