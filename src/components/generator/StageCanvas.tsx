import * as React from 'react'

import { FORMATS, type FormatKey } from '@/lib/template/formats'
import { TAU, colorName, type GradientSpec } from '@/lib/template/gradient'
import { renderTemplate, type SpeakerHit } from '@/lib/template/render'
import type {
  DesignState,
  PhotoAdjust,
  PhotoAsset,
  TagOffset,
} from '@/lib/template/state'
import { cn } from '@/lib/utils'

interface StageProps {
  format: FormatKey
  design: DesignState
  photos: Record<string, PhotoAsset | undefined>
  fontsReady: boolean
  onAdjust: (speakerId: string, format: FormatKey, adjust: PhotoAdjust) => void
  /** Moving a name tag, relative to its spot under the speaker. */
  onTagMove: (speakerId: string, format: FormatKey, offset: TagOffset) => void
  /** 2026: the point in the gradient's loop shown while paused, in radians. */
  time: number
  /** 2026: animate the gradient. The current point is kept in `timeRef`. */
  playing: boolean
  timeRef: React.MutableRefObject<number>
  /** 2026: moving the radial center or the mesh glows on the preview. */
  onGradientChange: (spec: GradientSpec) => void
}

interface Handle {
  name: string
  color: string
  at: [number, number]
  set: (p: [number, number]) => GradientSpec
}

/** Drag points for the radial center and the mesh glows, as in the generator. */
function gradientHandles(g: GradientSpec): Handle[] {
  if (g.mode === 'radial') {
    return [
      {
        name: 'Center',
        color: g.colors[0],
        at: g.center,
        set: (p) => ({ ...g, center: p }),
      },
    ]
  }
  if (g.mode === 'mesh') {
    return [0, 1].map((i) => ({
      name: `Glow ${i + 1} (${colorName(g.colors[i + 1])})`,
      color: g.colors[i + 1],
      at: g.points[i],
      set: (p) => {
        const points = [...g.points] as GradientSpec['points']
        points[i] = p
        return { ...g, points }
      },
    }))
  }
  return []
}

const clampPoint = (v: number) => Math.max(-0.2, Math.min(1.2, v))

const clampScale = (v: number) => Math.max(0.35, Math.min(2.5, v))

/** How close, in format pixels, a dragged photo gets before it snaps back. */
const SNAP_DISTANCE = 18

/** With snap to fit, offsets near the fitted spot snap to it. */
const magnet = (v: number, on: boolean) =>
  on && Math.abs(v) < SNAP_DISTANCE ? 0 : v

/** Which part of a speaker the pointer or keyboard is working on. */
type Part = 'photo' | 'tag'

interface Target {
  id: string
  part: Part
}

const same = (a: Target | null, b: Target | null) =>
  a?.id === b?.id && a?.part === b?.part

/**
 * Interactive preview: drag a speaker photo to move it, scroll over it to
 * zoom, and drag a name tag to move it. Tags move with their speaker.
 */
export function StageCanvas({
  format,
  design,
  photos,
  fontsReady,
  onAdjust,
  onTagMove,
  time,
  playing,
  timeRef,
  onGradientChange,
}: StageProps) {
  const wrapRef = React.useRef<HTMLDivElement>(null)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const hitsRef = React.useRef<SpeakerHit[]>([])
  const tagHitsRef = React.useRef<SpeakerHit[]>([])
  const dragRef = React.useRef<{
    target: Target
    pointerId: number
    startX: number
    startY: number
    start: PhotoAdjust
    startTag: TagOffset
  } | null>(null)
  const [size, setSize] = React.useState({ w: 0, h: 0 })
  const [hover, setHover] = React.useState<Target | null>(null)
  const [drag, setDrag] = React.useState<Target | null>(null)
  const dragging = drag !== null
  const [selected, setSelected] = React.useState<Target | null>(null)
  const hoverId = hover?.part === 'photo' ? hover.id : null

  const f = FORMATS[format]

  // Fit the artboard inside the available space at the format's aspect ratio.
  React.useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const fit = () => {
      const r = el.getBoundingClientRect()
      const k = Math.min(r.width / f.w, r.height / f.h)
      setSize({
        w: Math.max(40, Math.floor(f.w * k)),
        h: Math.max(40, Math.floor(f.h * k)),
      })
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [f.w, f.h])

  const active = drag ?? hover
  const activeId = active?.part === 'photo' ? active.id : null
  const activeTagId = active?.part === 'tag' ? active.id : null

  // Latest props, for animation frames.
  const latest = React.useRef({
    design,
    photos,
    format,
    activeId,
    activeTagId,
    size,
    time,
  })
  React.useEffect(() => {
    latest.current = {
      design,
      photos,
      format,
      activeId,
      activeTagId,
      size,
      time,
    }
  })

  const draw = React.useCallback((t: number, live: boolean) => {
    const canvas = canvasRef.current
    const {
      design,
      photos,
      format,
      activeId,
      activeTagId,
      size,
      time,
    } = latest.current
    if (!canvas || !size.w) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const pw = Math.round(size.w * dpr)
    const ph = Math.round(size.h * dpr)
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const res = renderTemplate(ctx, format, design, {
      scale: pw / FORMATS[format].w,
      photos,
      preview: true,
      activeSpeakerId: activeId,
      activeTagId,
      t,
      live,
      // Keep the paused frame's text color while playing.
      toneT: time,
    })
    hitsRef.current = res.speakers
    tagHitsRef.current = res.tags
  }, [])

  // Still frames: redraw whenever something changes.
  React.useEffect(() => {
    if (playing) return
    const raf = requestAnimationFrame(() => draw(time, false))
    return () => cancelAnimationFrame(raf)
  }, [
    design,
    photos,
    format,
    size,
    fontsReady,
    activeId,
    activeTagId,
    playing,
    time,
    draw,
  ])

  // Playing: advance through the loop every frame.
  React.useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const loop = latest.current.design.gradientSpec.loop
      timeRef.current = (timeRef.current + (dt / loop) * TAU) % TAU
      draw(timeRef.current, true)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [playing, draw, timeRef])

  const handles = gradientHandles(design.gradientSpec)
  const [handleDrag, setHandleDrag] = React.useState(false)
  const pointFrom = (e: { clientX: number; clientY: number }) => {
    const r = canvasRef.current!.getBoundingClientRect()
    return [
      clampPoint((e.clientX - r.left) / r.width),
      clampPoint((e.clientY - r.top) / r.height),
    ] as [number, number]
  }

  const toFormat = (e: { clientX: number; clientY: number }) => {
    const r = canvasRef.current!.getBoundingClientRect()
    return {
      x: ((e.clientX - r.left) / r.width) * f.w,
      y: ((e.clientY - r.top) / r.height) * f.h,
    }
  }

  /** Name tags sit above the photos, so they're checked first. */
  const hitTest = (x: number, y: number): Target | null => {
    const visible = design.speakers.map((s) => s.id)
    const find = (hits: SpeakerHit[]) => {
      for (let i = hits.length - 1; i >= 0; i--) {
        const h = hits[i]
        if (!visible.includes(h.id)) continue
        if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
          return h.id
        }
      }
      return null
    }
    const tag = find(tagHitsRef.current)
    if (tag) return { id: tag, part: 'tag' }
    const photo = find(hitsRef.current)
    return photo ? { id: photo, part: 'photo' } : null
  }

  const adjustFor = (id: string) => {
    const sp = design.speakers.find((s) => s.id === id)
    return sp ? sp.adjust[format] : undefined
  }
  const tagFor = (id: string) => {
    const sp = design.speakers.find((s) => s.id === id)
    return sp ? sp.tag[format] : undefined
  }

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = toFormat(e)
    const target = hitTest(p.x, p.y)
    if (!target) return
    const start = adjustFor(target.id)
    const startTag = tagFor(target.id)
    if (!start || !startTag) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      target,
      pointerId: e.pointerId,
      startX: p.x,
      startY: p.y,
      start: { ...start },
      startTag: { ...startTag },
    }
    setSelected(target)
    setDrag(target)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = toFormat(e)
    const d = dragRef.current
    if (d && d.pointerId === e.pointerId) {
      const dx = p.x - d.startX
      const dy = p.y - d.startY
      if (d.target.part === 'tag') {
        // Tags settle back under their speaker when dragged close to it.
        onTagMove(d.target.id, format, {
          x: magnet(Math.round(d.startTag.x + dx), true),
          y: magnet(Math.round(d.startTag.y + dy), true),
        })
      } else {
        onAdjust(d.target.id, format, {
          ...d.start,
          x: magnet(Math.round(d.start.x + dx), design.snap),
          y: magnet(Math.round(d.start.y + dy), design.snap),
        })
      }
      return
    }
    const target = hitTest(p.x, p.y)
    if (!same(target, hover)) setHover(target)
  }

  const endDrag = () => {
    dragRef.current = null
    setDrag(null)
  }

  // Wheel zoom needs a non-passive listener to stop the page from scrolling.
  const wheelState = React.useRef({ design, format, onAdjust, hoverId })
  React.useEffect(() => {
    wheelState.current = { design, format, onAdjust, hoverId }
  })
  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onWheel = (e: WheelEvent) => {
      const s = wheelState.current
      if (!s.hoverId) return
      const sp = s.design.speakers.find((x) => x.id === s.hoverId)
      if (!sp) return
      e.preventDefault()
      const a = sp.adjust[s.format]
      let scale = clampScale(a.scale * Math.exp(-e.deltaY * 0.0015))
      // Settle on the snapped size when passing close to it.
      if (s.design.snap && a.scale !== 1 && Math.abs(scale - 1) < 0.025) {
        scale = 1
      }
      s.onAdjust(sp.id, s.format, { ...a, scale })
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [])

  const onKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    const id =
      selected && design.speakers.some((s) => s.id === selected.id)
        ? selected.id
        : design.speakers[0]?.id
    if (!id) return
    const a = adjustFor(id)
    if (!a) return
    const step = e.shiftKey ? 40 : 8
    // Alt (Option) with the arrows, or a selected tag, moves the name tag.
    const tagKeys: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    const dir = tagKeys[e.key]
    if (dir && (e.altKey || selected?.part === 'tag')) {
      const t = tagFor(id)
      if (!t) return
      e.preventDefault()
      setSelected({ id, part: 'tag' })
      onTagMove(id, format, { x: t.x + dir[0] * step, y: t.y + dir[1] * step })
      return
    }
    const moves: Record<string, Partial<PhotoAdjust>> = {
      ArrowLeft: { x: a.x - step },
      ArrowRight: { x: a.x + step },
      ArrowUp: { y: a.y - step },
      ArrowDown: { y: a.y + step },
      '+': { scale: clampScale(a.scale * 1.05) },
      '=': { scale: clampScale(a.scale * 1.05) },
      '-': { scale: clampScale(a.scale / 1.05) },
    }
    const m = moves[e.key]
    if (!m) return
    e.preventDefault()
    setSelected({ id, part: 'photo' })
    onAdjust(id, format, { ...a, ...m })
  }

  const describe = [
    design.title,
    design.subtitle,
    design.details,
    design.speakers
      .map((s) => s.name)
      .filter(Boolean)
      .join(', '),
  ]
    .map((s) => s.trim())
    .filter(Boolean)
    .join('. ')

  return (
    <div
      ref={wrapRef}
      className="flex min-h-0 w-full flex-1 items-center justify-center"
    >
      <div className="relative" style={{ width: size.w, height: size.h }}>
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="img"
          aria-label={`${f.label} preview, ${f.w} by ${f.h} pixels: ${describe}. Drag a speaker photo to move it and scroll to zoom. Drag a name tag to move it; it stays with its speaker. With the preview focused, arrow keys move the selected photo or name tag, Alt with the arrow keys moves the name tag, and plus or minus resize the photo.`}
          style={{ width: size.w, height: size.h }}
          className={cn(
            'block touch-none rounded-[3px] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.8)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background',
            dragging
              ? 'cursor-grabbing'
              : hover
                ? 'cursor-grab'
                : 'cursor-default',
          )}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onPointerLeave={() => !dragging && setHover(null)}
          onKeyDown={onKeyDown}
        />
        {handles.map((h) => (
          <button
            key={h.name}
            type="button"
            aria-label={`${h.name} position. Drag it, or use the arrow keys to move it.`}
            title={h.name}
            className={cn(
              'absolute size-[18px] -translate-x-1/2 -translate-y-1/2 touch-none rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.45),0_2px_8px_rgba(0,0,0,0.5)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              handleDrag ? 'cursor-grabbing' : 'cursor-grab',
            )}
            style={{
              left: `${h.at[0] * 100}%`,
              top: `${h.at[1] * 100}%`,
              background: h.color,
            }}
            onPointerDown={(e) => {
              e.preventDefault()
              e.currentTarget.setPointerCapture(e.pointerId)
              setHandleDrag(true)
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
              onGradientChange(h.set(pointFrom(e)))
            }}
            onPointerUp={() => setHandleDrag(false)}
            onPointerCancel={() => setHandleDrag(false)}
            onKeyDown={(e) => {
              const d = (
                {
                  ArrowLeft: [-1, 0],
                  ArrowRight: [1, 0],
                  ArrowUp: [0, -1],
                  ArrowDown: [0, 1],
                } as Record<string, [number, number]>
              )[e.key]
              if (!d) return
              e.preventDefault()
              const step = e.shiftKey ? 0.05 : 0.01
              onGradientChange(
                h.set([
                  clampPoint(h.at[0] + d[0] * step),
                  clampPoint(h.at[1] + d[1] * step),
                ]),
              )
            }}
          />
        ))}
      </div>
    </div>
  )
}
