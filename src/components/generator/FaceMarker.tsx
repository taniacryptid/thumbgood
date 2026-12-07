import * as React from 'react'
import { RotateCcw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { Framing } from '@/lib/template/framing'
import type { PhotoAsset } from '@/lib/template/state'

/** The three guides: the eye line, the chin line and the face's center. */
type Guide = 'eyes' | 'chin' | 'cx'

const BOX = 420

/**
 * The head position from the eye line, chin and face center, with the top of
 * the head and its width following the usual head proportions (or the
 * photo's previous ones, when they're plausible).
 */
export function framingFromGuides(
  g: { eyes: number; chin: number; cx: number },
  size: { w: number; h: number },
  previous: Framing,
): Framing {
  const eyes = Math.min(g.eyes, g.chin - 0.02)
  const chin = Math.max(g.chin, eyes + 0.02)
  const faceH = (chin - eyes) * size.h
  const prevFace = Math.max(1, (previous.chin - previous.eyes) * size.h)
  const ratio = Math.min(
    2.2,
    Math.max(1.3, (previous.width * size.w) / prevFace),
  )
  return {
    top: Math.max(0, eyes - (chin - eyes) * 1.3),
    eyes,
    chin,
    cx: Math.min(1, Math.max(0, g.cx)),
    width: Math.min(1, (faceH * ratio) / size.w),
  }
}

export function FaceMarker({
  asset,
  speakerLabel,
  onApply,
  onClose,
}: {
  asset: PhotoAsset
  speakerLabel: string
  onApply: (framing: Framing) => void
  onClose: () => void
}) {
  const src = asset.source
  const k = Math.min(BOX / src.width, BOX / src.height)
  const w = Math.round(src.width * k)
  const h = Math.round(src.height * k)
  const initial = React.useMemo(
    () => ({
      eyes: asset.framing.eyes,
      chin: asset.framing.chin,
      cx: asset.framing.cx,
    }),
    [asset.framing],
  )
  const [guides, setGuides] = React.useState(initial)
  const [dragging, setDragging] = React.useState<Guide | null>(null)
  // The dialog mounts its content after opening, so draw when the canvas
  // appears rather than in an effect.
  const canvasRef = React.useCallback(
    (c: HTMLCanvasElement | null) => {
      if (!c) return
      c.width = w * 2
      c.height = h * 2
      const ctx = c.getContext('2d')
      if (!ctx) return
      ctx.imageSmoothingQuality = 'high'
      const cut = asset.mode === 'cutout' ? asset.cutoutFull : null
      ctx.drawImage(cut ?? src, 0, 0, c.width, c.height)
    },
    [asset, src, w, h],
  )

  const toFrac = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    return {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    }
  }

  /** The guide nearest the pointer: a line within reach, else the closest. */
  const nearest = (p: { x: number; y: number }): Guide => {
    const dEyes = Math.abs(p.y - guides.eyes) * h
    const dChin = Math.abs(p.y - guides.chin) * h
    const dCx = Math.abs(p.x - guides.cx) * w
    if (dCx < 10 && dCx < Math.min(dEyes, dChin)) return 'cx'
    return dEyes <= dChin ? 'eyes' : 'chin'
  }

  const move = (g: Guide, p: { x: number; y: number }) =>
    setGuides((prev) => ({ ...prev, [g]: g === 'cx' ? p.x : p.y }))

  const nudge = (g: Guide, by: number) =>
    setGuides((prev) => ({
      ...prev,
      [g]: Math.min(1, Math.max(0, prev[g] + by)),
    }))

  const line = (g: Guide, label: string) => {
    const vertical = g === 'cx'
    const pos = `${guides[g] * 100}%`
    return (
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-orientation={vertical ? 'horizontal' : 'vertical'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(guides[g] * 100)}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 0.02 : 0.005
          const keys: Record<string, number> = vertical
            ? { ArrowLeft: -step, ArrowRight: step }
            : { ArrowUp: -step, ArrowDown: step }
          if (keys[e.key] === undefined) return
          e.preventDefault()
          nudge(g, keys[e.key])
        }}
        className="absolute outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={
          vertical
            ? { left: pos, top: 0, bottom: 0, width: 0 }
            : { top: pos, left: 0, right: 0, height: 0 }
        }
      >
        <span
          className={
            vertical
              ? 'absolute inset-y-0 -left-px border-l-2 border-dashed border-primary/80'
              : 'absolute inset-x-0 -top-px h-0.5 bg-primary'
          }
        />
        {vertical ? null : (
          <span className="absolute -top-2.5 left-1.5 rounded bg-background/85 px-1.5 font-mono text-[10px] leading-5 text-foreground">
            {label}
          </span>
        )}
      </div>
    )
  }

  return (
    <Dialog open onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="max-w-[min(520px,calc(100vw-2rem))]">
        <DialogHeader>
          <DialogTitle>Mark face · {speakerLabel}</DialogTitle>
          <DialogDescription>
            Drag the lines to the eyes and the bottom of the chin, and the
            dotted line to the middle of the face. Every size uses this to size
            and line up the photo.
          </DialogDescription>
        </DialogHeader>
        <div
          className="checker relative mx-auto touch-none overflow-hidden rounded-lg select-none"
          style={{ width: w, height: h, maxWidth: '100%' }}
          onPointerDown={(e) => {
            const p = toFrac(e)
            const g = nearest(p)
            e.currentTarget.setPointerCapture(e.pointerId)
            setDragging(g)
            move(g, p)
          }}
          onPointerMove={(e) => {
            if (dragging) move(dragging, toFrac(e))
          }}
          onPointerUp={() => setDragging(null)}
          onPointerCancel={() => setDragging(null)}
        >
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="block h-full w-full"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bg-primary/10"
            style={{
              top: `${guides.eyes * 100}%`,
              height: `${Math.max(0, guides.chin - guides.eyes) * 100}%`,
              left: 0,
              right: 0,
            }}
          />
          {line('eyes', 'Eyes')}
          {line('chin', 'Chin')}
          {line('cx', 'Face center')}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            variant="ghost"
            size="sm"
            className="rounded-full"
            onClick={() => setGuides(initial)}
          >
            <RotateCcw />
            Reset
          </Button>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="rounded-full"
              onClick={() =>
                onApply(
                  framingFromGuides(
                    guides,
                    { w: src.width, h: src.height },
                    asset.framing,
                  ),
                )
              }
            >
              Use these lines
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
