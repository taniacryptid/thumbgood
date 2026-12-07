/**
 * Turning uploads into brand kit artwork in the browser: logos become
 * one-color PNG masks, and speaker photos become people. Both are held as
 * data URLs until the kit is saved (see uploadPending in account/api.ts).
 */

import type { BrandPerson, LogoArt } from './kit'
import { hasTransparency, trimTransparent } from '@/lib/template/photo'
import type { PhotoAsset } from '@/lib/template/state'

const MAX_LOGO = 1200
const MAX_PERSON = 1000

function canvasOf(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

/** SVGs without a size get one from their viewBox, so they draw at all. */
async function svgUrl(file: File) {
  const text = await file.text()
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  const svg = doc.documentElement
  if (svg.nodeName !== 'svg') throw new Error('That SVG couldn’t be read.')
  const vb = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number)
  const w = parseFloat(svg.getAttribute('width') ?? '') || vb[2] || 1000
  const h = parseFloat(svg.getAttribute('height') ?? '') || vb[3] || 1000
  const k = MAX_LOGO / Math.max(w, h)
  svg.setAttribute('width', String(w * k))
  svg.setAttribute('height', String(h * k))
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
    type: 'image/svg+xml',
  })
  return URL.createObjectURL(blob)
}

/**
 * A logo from an SVG, PNG or JPEG. Logos are drawn in one color, so only the
 * shape matters: transparent images keep their transparency, and logos on a
 * solid background have it knocked out (by lightness, against the corner).
 */
export async function logoFromFile(file: File): Promise<LogoArt> {
  const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)
  if (!isSvg && !file.type.startsWith('image/'))
    throw new Error('Choose an SVG, PNG or JPEG logo.')
  const url = isSvg ? await svgUrl(file) : URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode().catch(() => {
      throw new Error('That logo couldn’t be read. Try an SVG or PNG.')
    })
    const k = Math.min(
      1,
      MAX_LOGO / Math.max(img.naturalWidth, img.naturalHeight),
    )
    const c = canvasOf(img.naturalWidth * k, img.naturalHeight * k)
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(img, 0, 0, c.width, c.height)
    if (!hasTransparency(c)) knockOut(ctx, c.width, c.height)
    const { canvas } = trimTransparent(c)
    return {
      width: canvas.width,
      height: canvas.height,
      image: canvas.toDataURL('image/png'),
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}

const lum = (d: Uint8ClampedArray, i: number) =>
  (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255

/** Makes the background transparent: the logo is whatever differs from it. */
function knockOut(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  const bg = lum(d, 0)
  for (let i = 0; i < d.length; i += 4) {
    const a = Math.min(1, Math.abs(lum(d, i) - bg) * 2.2)
    d[i] = d[i + 1] = d[i + 2] = 0
    d[i + 3] = Math.round(a * 255)
  }
  ctx.putImageData(img, 0, 0)
}

/** A person for the brand kit from a speaker's photo, name and role. */
export function personFromPhoto(
  photo: PhotoAsset,
  name: string,
  role: string,
): BrandPerson {
  // The cut-out at the source's size, so the framing fractions still fit.
  const src =
    photo.mode === 'cutout' && photo.cutoutFull
      ? photo.cutoutFull
      : photo.source
  const k = Math.min(1, MAX_PERSON / Math.max(src.width, src.height))
  const c = canvasOf(src.width * k, src.height * k)
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height)
  const transparent = hasTransparency(c)
  return {
    id: `p-${crypto.randomUUID().slice(0, 8)}`,
    name: name.trim(),
    role: role.trim(),
    photo: transparent
      ? c.toDataURL('image/png')
      : c.toDataURL('image/jpeg', 0.9),
    framing: photo.framing,
  }
}
