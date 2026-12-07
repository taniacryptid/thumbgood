/**
 * Helpers for the cut-out touch-up editor.
 *
 * The editor keeps the original photo untouched and paints into a mask the
 * same size as the photo. The visible cut-out is always the photo clipped by
 * that mask, so erased areas can be painted back at full quality.
 */

import type { PhotoAsset } from './state'

export type BrushMode = 'erase' | 'restore'

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

export function copyCanvas(src: HTMLCanvasElement) {
  const c = makeCanvas(src.width, src.height)
  c.getContext('2d')!.drawImage(src, 0, 0)
  return c
}

/**
 * The starting mask: the current cut-out when there is one, otherwise fully
 * opaque so the whole photo shows and the background can be erased by hand.
 */
export function createMask(asset: PhotoAsset) {
  const { width: w, height: h } = asset.source
  const mask = makeCanvas(w, h)
  const ctx = mask.getContext('2d', { willReadFrequently: true })!
  if (asset.cutoutFull) {
    ctx.drawImage(asset.cutoutFull, 0, 0, w, h)
  } else {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
  }
  return mask
}

/** Draws the photo clipped by the mask into `out`, which must match the photo's size. */
export function composite(
  source: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  out: HTMLCanvasElement,
) {
  const ctx = out.getContext('2d')!
  ctx.save()
  ctx.globalCompositeOperation = 'copy'
  ctx.drawImage(source, 0, 0)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(mask, 0, 0)
  ctx.restore()
  return out
}

/** Paints one round, optionally soft brush dab into the mask. */
export function stamp(
  mask: HTMLCanvasElement,
  x: number,
  y: number,
  radius: number,
  softness: number,
  mode: BrushMode,
) {
  const ctx = mask.getContext('2d')!
  ctx.save()
  ctx.globalCompositeOperation =
    mode === 'erase' ? 'destination-out' : 'source-over'
  // A gradient whose radii are equal paints nothing, so keep the core smaller.
  const inner = radius * Math.min(0.97, 1 - softness)
  const g = ctx.createRadialGradient(x, y, inner, x, y, radius)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Dabs evenly along a stroke segment so fast drags leave no gaps. */
export function strokeSegment(
  mask: HTMLCanvasElement,
  from: { x: number; y: number },
  to: { x: number; y: number },
  radius: number,
  softness: number,
  mode: BrushMode,
) {
  const dist = Math.hypot(to.x - from.x, to.y - from.y)
  const spacing = Math.max(1, radius * 0.25)
  const steps = Math.max(1, Math.ceil(dist / spacing))
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    stamp(
      mask,
      from.x + (to.x - from.x) * t,
      from.y + (to.y - from.y) * t,
      radius,
      softness,
      mode,
    )
  }
}

/** Separable min (erode) or box-average (smooth) pass over an alpha channel. */
function filterAlpha(
  alpha: Uint8ClampedArray,
  w: number,
  h: number,
  radius: number,
  kind: 'min' | 'mean',
) {
  const tmp = new Uint8ClampedArray(alpha.length)
  const pass = (
    src: Uint8ClampedArray,
    dst: Uint8ClampedArray,
    horizontal: boolean,
  ) => {
    const outer = horizontal ? h : w
    const inner = horizontal ? w : h
    for (let o = 0; o < outer; o++) {
      for (let i = 0; i < inner; i++) {
        let acc = kind === 'min' ? 255 : 0
        for (let k = -radius; k <= radius; k++) {
          // Clamp at the edges so photos cropped by the frame keep their edge.
          const j = Math.min(inner - 1, Math.max(0, i + k))
          const v = horizontal ? src[o * w + j] : src[j * w + o]
          if (kind === 'min') {
            if (v < acc) acc = v
          } else acc += v
        }
        const value = kind === 'min' ? acc : acc / (radius * 2 + 1)
        if (horizontal) dst[o * w + i] = value
        else dst[i * w + o] = value
      }
    }
  }
  pass(alpha, tmp, true)
  pass(tmp, alpha, false)
}

/**
 * Rewrites the mask from the current cut-out's alpha after shrinking the edge
 * by one pixel (removes leftover halo) or smoothing it (softens jagged edges).
 */
export function refineEdges(
  source: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  kind: 'shrink' | 'smooth',
) {
  const { width: w, height: h } = mask
  const cut = composite(source, mask, makeCanvas(w, h))
  const data = cut
    .getContext('2d', { willReadFrequently: true })!
    .getImageData(0, 0, w, h).data
  const alpha = new Uint8ClampedArray(w * h)
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3]
  filterAlpha(alpha, w, h, 1, kind === 'shrink' ? 'min' : 'mean')
  const ctx = mask.getContext('2d', { willReadFrequently: true })!
  const out = ctx.createImageData(w, h)
  for (let i = 0; i < alpha.length; i++) {
    out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = 255
    out.data[i * 4 + 3] = alpha[i]
  }
  ctx.putImageData(out, 0, 0)
}
