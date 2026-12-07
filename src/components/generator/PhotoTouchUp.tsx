import * as React from 'react'
import {
  Brush,
  Eraser,
  Minimize2,
  RotateCcw,
  Sparkles,
  Undo2,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { PALETTE } from '@/lib/template/brand'
import type { PhotoAsset } from '@/lib/template/state'
import {
  composite,
  copyCanvas,
  createMask,
  refineEdges,
  strokeSegment,
  stamp,
  type BrushMode,
} from '@/lib/template/touch-up'
import { cn } from '@/lib/utils'

import { RangeRow, Segmented, ToggleRow } from './controls'

type Backdrop = 'artwork' | 'checker' | 'light'
type Zoom = '1' | '2' | '3'

const MAX_HISTORY = 15

/** The artwork's background, shown behind the photo while touching up. */
export interface ArtworkSwatch {
  name: string
  /** Top-to-bottom colors. */
  colors: string[]
}

interface PhotoTouchUpProps {
  asset: PhotoAsset
  artwork: ArtworkSwatch
  speakerLabel: string
  onApply: (cutout: HTMLCanvasElement) => void
  onClose: () => void
}

export function PhotoTouchUp({
  asset,
  artwork,
  speakerLabel,
  onApply,
  onClose,
}: PhotoTouchUpProps) {
  const source = asset.source
  const { width: w, height: h } = source
  const longSide = Math.max(w, h)

  // The mask and its undo history are plain canvases, kept out of React state.
  const [mask] = React.useState(() => createMask(asset))
  const [initial] = React.useState(() => copyCanvas(mask))
  const [comp] = React.useState(() => copyCanvas(source))
  const history = React.useRef<HTMLCanvasElement[]>([])
  const [historyLength, setHistoryLength] = React.useState(0)

  const [mode, setMode] = React.useState<BrushMode>('erase')
  const [size, setSize] = React.useState(() =>
    Math.max(4, Math.round(longSide * 0.04)),
  )
  const [softness, setSoftness] = React.useState(0.5)
  const [backdrop, setBackdrop] = React.useState<Backdrop>('artwork')
  const [showRemoved, setShowRemoved] = React.useState(true)
  const [zoom, setZoom] = React.useState<Zoom>('1')
  const [box, setBox] = React.useState({ w: 0, h: 0 })

  const viewportRef = React.useRef<HTMLDivElement | null>(null)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const cursorRef = React.useRef<HTMLDivElement>(null)
  const stroke = React.useRef<{ id: number; x: number; y: number } | null>(null)
  const frame = React.useRef(0)

  // Track the viewport size so the photo fits it at 1×. The dialog content
  // mounts in a portal, so a callback ref catches the element when it appears.
  const observer = React.useRef<ResizeObserver | null>(null)
  const viewportCallback = React.useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect()
    viewportRef.current = el
    if (!el) return
    const measure = () =>
      setBox({ w: el.clientWidth - 32, h: el.clientHeight - 32 })
    measure()
    observer.current = new ResizeObserver(measure)
    observer.current.observe(el)
  }, [])
  React.useEffect(() => () => observer.current?.disconnect(), [])

  const fit = box.w > 0 && box.h > 0 ? Math.min(box.w / w, box.h / h) : 0
  const cssW = Math.max(1, Math.round(w * fit * Number(zoom)))
  const cssH = Math.max(1, Math.round(h * fit * Number(zoom)))

  const draw = React.useCallback(() => {
    const view = canvasRef.current
    if (!view) return
    composite(source, mask, comp)
    const ctx = view.getContext('2d')!
    const vw = view.width
    const vh = view.height
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, vw, vh)
    if (backdrop === 'artwork') {
      const g = ctx.createLinearGradient(0, 0, 0, vh)
      artwork.colors.forEach((c, i, all) =>
        g.addColorStop(all.length > 1 ? i / (all.length - 1) : 0, c),
      )
      ctx.fillStyle = g
      ctx.fillRect(0, 0, vw, vh)
    } else if (backdrop === 'light') {
      ctx.fillStyle = PALETTE.white
      ctx.fillRect(0, 0, vw, vh)
    }
    ctx.imageSmoothingQuality = 'high'
    if (showRemoved) {
      // A faint ghost of what was removed, so it's clear what Restore brings back.
      ctx.globalAlpha = 0.2
      ctx.drawImage(source, 0, 0, vw, vh)
      ctx.globalAlpha = 1
    }
    ctx.drawImage(comp, 0, 0, vw, vh)
  }, [source, mask, comp, backdrop, showRemoved, artwork])

  const requestDraw = React.useCallback(() => {
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      draw()
    })
  }, [draw])

  React.useEffect(() => () => cancelAnimationFrame(frame.current), [])

  // Resize the backing store when the on-screen size changes, then redraw.
  React.useLayoutEffect(() => {
    const view = canvasRef.current
    if (!view || fit === 0) return
    const dpr = window.devicePixelRatio || 1
    const bw = Math.max(1, Math.round(Math.min(cssW * dpr, Math.max(w, cssW))))
    const bh = Math.max(1, Math.round((bw * h) / w))
    if (view.width !== bw || view.height !== bh) {
      view.width = bw
      view.height = bh
    }
    draw()
  }, [cssW, fit, w, h, draw])

  const pushHistory = () => {
    history.current.push(copyCanvas(mask))
    if (history.current.length > MAX_HISTORY) history.current.shift()
    setHistoryLength(history.current.length)
  }

  const replaceMask = (from: HTMLCanvasElement) => {
    const ctx = mask.getContext('2d')!
    ctx.save()
    ctx.globalCompositeOperation = 'copy'
    ctx.drawImage(from, 0, 0)
    ctx.restore()
    requestDraw()
  }

  const undo = () => {
    const prev = history.current.pop()
    setHistoryLength(history.current.length)
    if (prev) replaceMask(prev)
  }

  const reset = () => {
    pushHistory()
    replaceMask(initial)
  }

  const refine = (kind: 'shrink' | 'smooth') => {
    pushHistory()
    refineEdges(source, mask, kind)
    requestDraw()
  }

  const toImage = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * w,
      y: ((e.clientY - rect.top) / rect.height) * h,
    }
  }

  const moveCursor = (e: React.PointerEvent) => {
    const cursor = cursorRef.current
    const view = canvasRef.current
    if (!cursor || !view) return
    const rect = view.getBoundingClientRect()
    const d = (size / w) * rect.width
    cursor.style.width = `${d}px`
    cursor.style.height = `${d}px`
    cursor.style.transform = `translate(${e.clientX - rect.left - d / 2}px, ${
      e.clientY - rect.top - d / 2
    }px)`
    cursor.style.opacity = '1'
  }

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    pushHistory()
    const p = toImage(e)
    stroke.current = { id: e.pointerId, ...p }
    stamp(mask, p.x, p.y, size / 2, softness, mode)
    requestDraw()
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    moveCursor(e)
    const s = stroke.current
    if (!s || s.id !== e.pointerId) return
    const p = toImage(e)
    strokeSegment(mask, s, p, size / 2, softness, mode)
    stroke.current = { id: s.id, ...p }
    requestDraw()
  }

  const endStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stroke.current?.id === e.pointerId) stroke.current = null
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const target = e.target as HTMLElement
    if (target.tagName === 'INPUT' && target.getAttribute('type') !== 'range')
      return
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      undo()
    } else if (e.key === '[' || e.key === ']') {
      e.preventDefault()
      const k = e.key === ']' ? 1.2 : 1 / 1.2
      setSize((s) => Math.round(Math.min(longSide * 0.3, Math.max(2, s * k))))
    } else if (e.key.toLowerCase() === 'e' && !e.metaKey && !e.ctrlKey) {
      setMode('erase')
    } else if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) {
      setMode('restore')
    }
  }

  const apply = () => {
    const out = document.createElement('canvas')
    out.width = w
    out.height = h
    onApply(composite(source, mask, out))
  }

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent
        onKeyDown={onKeyDown}
        className="flex max-h-[94dvh] flex-col gap-4 p-4 sm:max-w-5xl sm:p-5"
      >
        <DialogHeader>
          <DialogTitle>Touch up cut-out · {speakerLabel}</DialogTitle>
          <DialogDescription>
            Paint with Erase to remove leftover background. Paint with Restore
            to bring back hair, ears, or shoulders. Changes apply to every size.
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[minmax(0,1fr)_240px]">
          <div
            ref={viewportCallback}
            className={cn(
              'relative h-[46dvh] overflow-auto rounded-lg border border-border md:h-[64dvh]',
              backdrop === 'checker' ? 'checker' : 'bg-background',
            )}
          >
            <div
              className="relative m-4"
              style={{ width: cssW, height: cssH, minWidth: cssW }}
            >
              <canvas
                ref={canvasRef}
                aria-label={`Photo of ${speakerLabel}. Drag to ${mode === 'erase' ? 'erase background' : 'restore the photo'}.`}
                role="img"
                className="block size-full cursor-none touch-none"
                style={{ width: cssW, height: cssH }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endStroke}
                onPointerCancel={endStroke}
                onPointerLeave={() => {
                  if (cursorRef.current) cursorRef.current.style.opacity = '0'
                }}
              />
              <div
                ref={cursorRef}
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute top-0 left-0 rounded-full border opacity-0 shadow-[0_0_0_1px_rgba(0,0,0,0.6)]',
                  mode === 'erase'
                    ? 'border-white bg-white/10'
                    : 'border-primary bg-primary/15',
                )}
              />
            </div>
          </div>

          <div className="space-y-5 overflow-y-auto pr-1">
            <div className="space-y-2">
              <div className="text-xs text-muted-foreground">Brush</div>
              <Segmented
                label="Brush"
                value={mode}
                onChange={setMode}
                options={[
                  {
                    value: 'erase',
                    title: 'Erase background (E)',
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <Eraser className="size-3.5" />
                        Erase
                      </span>
                    ),
                  },
                  {
                    value: 'restore',
                    title: 'Restore the photo (R)',
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <Brush className="size-3.5" />
                        Restore
                      </span>
                    ),
                  },
                ]}
              />
              <div className="space-y-1 pt-1">
                <RangeRow
                  id="touchup-size"
                  label="Size"
                  value={size}
                  min={2}
                  max={Math.round(longSide * 0.3)}
                  step={1}
                  format={(v) => `${v}px`}
                  onChange={setSize}
                />
                <RangeRow
                  id="touchup-softness"
                  label="Softness"
                  value={softness}
                  min={0}
                  max={1}
                  step={0.01}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={setSoftness}
                />
              </div>
              <p className="text-[11px] leading-snug text-muted-foreground">
                Press E or R to switch, and [ or ] to resize.
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs text-muted-foreground">Edges</div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  title="Trim one pixel off the outline to clear a light or dark halo"
                  onClick={() => refine('shrink')}
                >
                  <Minimize2 />
                  Shrink
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  title="Soften a jagged outline"
                  onClick={() => refine('smooth')}
                >
                  <Sparkles />
                  Smooth
                </Button>
              </div>
              <p className="text-[11px] leading-snug text-muted-foreground">
                Each click trims or softens the outline a little more.
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs text-muted-foreground">Preview on</div>
              <Segmented
                label="Preview background"
                value={backdrop}
                onChange={setBackdrop}
                options={[
                  { value: 'artwork', label: artwork.name },
                  { value: 'checker', label: 'Checker' },
                  { value: 'light', label: 'Light' },
                ]}
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs text-muted-foreground">Zoom</div>
              <Segmented
                label="Zoom"
                value={zoom}
                onChange={setZoom}
                options={[
                  { value: '1', label: 'Fit' },
                  { value: '2', label: '2×' },
                  { value: '3', label: '3×' },
                ]}
              />
            </div>

            <ToggleRow
              id="touchup-ghost"
              label="Show removed areas"
              hint="Faintly shows the erased background."
              checked={showRemoved}
              onChange={setShowRemoved}
            />

            <div className="flex flex-wrap gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                className="rounded-full"
                disabled={historyLength === 0}
                onClick={undo}
              >
                <Undo2 />
                Undo
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="rounded-full"
                title="Go back to the cut-out you started with"
                onClick={reset}
              >
                <RotateCcw />
                Reset
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" className="rounded-full" onClick={onClose}>
            Cancel
          </Button>
          <Button className="rounded-full" onClick={apply}>
            Apply
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
