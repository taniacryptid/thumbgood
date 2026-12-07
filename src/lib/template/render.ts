/**
 * Entry point for drawing the artwork: sets up the transform for the output
 * scale and draws the layout from `render-2026.ts`.
 */

import { FORMATS, type FormatKey } from './formats'
import {
  byDrawOrder,
  drawActiveOutline,
  type RenderOptions,
  type RenderResult,
} from './draw'
import { renderBrand2026 } from './render-2026'
import { renderThumbnail } from './render-thumbnail'
import type { DesignState } from './state'

export {
  CANVAS_FONTS,
  FONT_MONO,
  FONT_SANS,
  type RenderOptions,
  type RenderResult,
  type SpeakerHit,
} from './draw'

/**
 * Draws the full graphic for one format. The canvas must already be sized to
 * `format.w * scale` by `format.h * scale`.
 */
export function renderTemplate(
  ctx: CanvasRenderingContext2D,
  formatKey: FormatKey,
  state: DesignState,
  opts: RenderOptions,
): RenderResult {
  const f = FORMATS[formatKey]
  ctx.save()
  ctx.setTransform(opts.scale, 0, 0, opts.scale, 0, 0)
  ctx.clearRect(0, 0, f.w, f.h)

  // Video thumbnails have a layout of their own.
  const { placements, tags } = f.layout.thumbnail
    ? renderThumbnail(ctx, f, state, opts)
    : renderBrand2026(ctx, f, state, opts)

  // Hit areas include any extension below the photo, which drags with it.
  // Framed photos are hit within their frame. They're listed back to front,
  // so the stage picks the one drawn on top.
  const speakers = byDrawOrder(placements).map((p) =>
    p.frame
      ? {
          id: p.id,
          x: p.frame.cx - p.frame.d / 2,
          y: p.frame.cy - p.frame.d / 2,
          w: p.frame.d,
          h: p.frame.d,
        }
      : {
          id: p.id,
          ...p.rect,
          h: Math.max(p.rect.h, (p.extendTo ?? 0) - p.rect.y),
        },
  )

  if (opts.preview) {
    const tag = tags.find((h) => h.id === opts.activeTagId)
    const photo = speakers.find((h) => h.id === opts.activeSpeakerId)
    if (tag) drawActiveOutline(ctx, f, tag, f.layout.pad * 0.06)
    else if (photo) drawActiveOutline(ctx, f, photo)
  }

  ctx.restore()
  return { speakers, tags }
}

/** Renders a format at full size into a new canvas, for downloads. */
export function renderToCanvas(
  formatKey: FormatKey,
  state: DesignState,
  photos: RenderOptions['photos'],
  t = 0,
) {
  const f = FORMATS[formatKey]
  const canvas = document.createElement('canvas')
  canvas.width = f.w
  canvas.height = f.h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available in this browser.')
  renderTemplate(ctx, formatKey, state, { scale: 1, photos, t })
  return canvas
}
