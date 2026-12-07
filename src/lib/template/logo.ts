import type { BrandKit, LogoArt } from '@/lib/brand/kit'
import { PALETTE, getBrand, onBrandChange } from './brand'

/**
 * The active brand's logo. Each kit has three pieces of artwork (the mark,
 * the full logo and the wordmark), as SVG paths or uploaded images, and they
 * are always drawn in a single color: white, black or the accent (see
 * LOGO_COLORS).
 */

export type LogoPiece = 'mark' | 'full' | 'wordmark'

export const logoArt = (piece: LogoPiece): LogoArt => getBrand().logo[piece]

/** Width over height of a piece of the logo. */
export const logoAspect = (piece: LogoPiece) => {
  const a = logoArt(piece)
  return a.width / a.height
}

export type LogoStyle = 'full' | 'mark' | 'wordmark' | 'tile' | 'none'

export const LOGO_STYLES: {
  value: LogoStyle
  label: string
  hint: string
}[] = [
  { value: 'full', label: 'Full logo', hint: 'Mark and wordmark' },
  { value: 'mark', label: 'Mark', hint: 'The mark on its own' },
  { value: 'wordmark', label: 'Wordmark', hint: 'The wordmark on its own' },
  {
    value: 'tile',
    label: 'Tile',
    hint: 'The mark in black (or the accent) on a white app-icon tile',
  },
  { value: 'none', label: 'None', hint: 'No logo' },
]

/**
 * The logo's color. Auto picks white or black, whichever reads better where
 * the logo sits. Black is the kit's logo black (pure black by default).
 * `red` is the kit's accent; the value keeps its old name for saved designs.
 */
export type LogoColor = 'auto' | 'white' | 'black' | 'red'

export let LOGO_HEX: Record<Exclude<LogoColor, 'auto'>, string>
onBrandChange(() => {
  LOGO_HEX = {
    white: PALETTE.white,
    black: getBrand().logoBlack,
    red: PALETTE.red,
  }
})

export const LOGO_COLORS: { value: LogoColor; label: string; hint: string }[] =
  [
    {
      value: 'auto',
      label: 'Auto',
      hint: 'White or black, whichever reads better',
    },
    { value: 'white', label: 'White', hint: 'White' },
    { value: 'black', label: 'Black', hint: 'Black' },
    { value: 'red', label: 'Accent', hint: 'The brand’s accent color' },
  ]

/** The logo's #rrggbb color, given the color chosen for it automatically. */
export const logoHex = (c: LogoColor, auto: 'light' | 'dark') =>
  LOGO_HEX[c === 'auto' ? (auto === 'light' ? 'white' : 'black') : c]

/* ---------- Drawing ---------- */

const paths = new Map<string, Path2D>()
const images = new Map<string, HTMLImageElement>()
const tinted = new Map<string, HTMLCanvasElement>()

/** Loads a kit's logo images, so drawing them can stay synchronous. */
export async function loadLogoImages(kit: BrandKit) {
  const srcs = [kit.logo.mark, kit.logo.full, kit.logo.wordmark]
    .map((a) => a.image)
    .filter((s): s is string => !!s && !images.has(s))
  await Promise.all(
    srcs.map(async (src) => {
      const img = new Image()
      img.src = src
      try {
        await img.decode()
        images.set(src, img)
      } catch {
        // A broken logo draws nothing rather than stopping the artwork.
      }
    }),
  )
}

/**
 * An image logo in one color: the image's transparency is the shape. Kept
 * per device size and color, since thumbnails and the preview reuse them.
 */
function tintedImage(
  img: HTMLImageElement,
  w: number,
  h: number,
  color: string,
) {
  const key = `${img.src.slice(-64)}|${img.src.length}|${w}x${h}|${color}`
  let c = tinted.get(key)
  if (!c) {
    c = document.createElement('canvas')
    c.width = w
    c.height = h
    const x = c.getContext('2d')!
    x.imageSmoothingQuality = 'high'
    x.drawImage(img, 0, 0, w, h)
    x.globalCompositeOperation = 'source-in'
    x.fillStyle = color
    x.fillRect(0, 0, w, h)
    if (tinted.size > 48) tinted.delete(tinted.keys().next().value!)
    tinted.set(key, c)
  }
  return c
}

/** Draws a piece of the logo into the box (x, y, w, h), in one color. */
export function drawLogoPiece(
  ctx: CanvasRenderingContext2D,
  piece: LogoPiece,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  const art = logoArt(piece)
  if (art.path) {
    let p = paths.get(art.path)
    if (!p) {
      p = new Path2D(art.path)
      paths.set(art.path, p)
    }
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(w / art.width, h / art.height)
    ctx.fillStyle = color
    ctx.fill(p)
    ctx.restore()
    return
  }
  const img = art.image ? images.get(art.image) : undefined
  if (!img) return
  const t = ctx.getTransform()
  const k = Math.hypot(t.a, t.b) || 1
  const pw = Math.max(1, Math.ceil(w * k))
  const ph = Math.max(1, Math.ceil(h * k))
  ctx.drawImage(tintedImage(img, pw, ph, color), x, y, w, h)
}
