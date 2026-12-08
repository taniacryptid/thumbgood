import * as React from 'react'
import { RotateCcw } from 'lucide-react'

import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'

// Color math for the picker: hex <-> HSV (the square is saturation by value).

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))

export function hexToHsv(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  let h = 0
  if (d) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h = (h * 60 + 360) % 360
  }
  return [h, max ? d / max : 0, max]
}

export function hsvToHex(h: number, s: number, v: number) {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return (
    '#' +
    [f(5), f(3), f(1)]
      .map((c) =>
        Math.round(clamp(c) * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

/** Five steps from darker to lighter around a color, the color in the middle. */
function shades(hex: string) {
  const [h, s, v] = hexToHsv(hex)
  return [
    hsvToHex(h, clamp(s * 1.05), v * 0.55),
    hsvToHex(h, clamp(s * 1.02), v * 0.78),
    hex,
    hsvToHex(h, s * 0.72, clamp(v + (1 - v) * 0.5)),
    hsvToHex(h, s * 0.4, clamp(v + (1 - v) * 0.85)),
  ]
}

const isHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v)

/** Drag in a box, reporting the pointer as 0–1 fractions. */
function useDrag(onMove: (x: number, y: number) => void) {
  const ref = React.useRef<HTMLDivElement>(null)
  const move = (e: React.PointerEvent) => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    onMove(
      clamp((e.clientX - r.left) / r.width),
      clamp((e.clientY - r.top) / r.height),
    )
  }
  return {
    ref,
    onPointerDown: (e: React.PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      move(e)
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e)
    },
  }
}

/**
 * The color picker's panel: a saturation and brightness square, a hue strip,
 * the hex code, quick shades, and (optionally) the kit's other colors.
 */
export function ColorPanel({
  value,
  original,
  suggestions,
  onChange,
}: {
  value: string
  /** The color before this edit, offered as Reset. */
  original?: string
  /** Other colors to pick from (the kit's palette). */
  suggestions?: { hex: string; name: string }[]
  onChange: (hex: string) => void
}) {
  // Hue is kept separately so greys and black don't lose it while dragging.
  const [keptHue, setHue] = React.useState(() => hexToHsv(value)[0])
  // The hex field while it's being typed in (null shows the value).
  const [text, setText] = React.useState<string | null>(null)
  const parsed = hexToHsv(value)
  const hsv: [number, number, number] = [
    parsed[1] && parsed[2] ? parsed[0] : keptHue,
    parsed[1],
    parsed[2],
  ]

  const set = (next: [number, number, number]) => {
    setHue(next[0])
    onChange(hsvToHex(...next))
  }
  const square = useDrag((x, y) => set([hsv[0], x, 1 - y]))
  const hue = useDrag((x) => set([x * 359.9, hsv[1], hsv[2]]))

  const step = (e: React.KeyboardEvent, which: 'square' | 'hue') => {
    const d = e.shiftKey ? 0.1 : 0.02
    const [h, s, v] = hsv
    const keys: Record<string, [number, number, number]> =
      which === 'square'
        ? {
            ArrowLeft: [h, clamp(s - d), v],
            ArrowRight: [h, clamp(s + d), v],
            ArrowUp: [h, s, clamp(v + d)],
            ArrowDown: [h, s, clamp(v - d)],
          }
        : {
            ArrowLeft: [(h - d * 180 + 360) % 360, s, v],
            ArrowRight: [(h + d * 180) % 360, s, v],
          }
    const next = keys[e.key]
    if (!next) return
    e.preventDefault()
    set(next)
  }

  return (
    <div className="space-y-3">
      <div
        {...square}
        role="slider"
        tabIndex={0}
        aria-label="Saturation and brightness"
        aria-valuetext={value}
        onKeyDown={(e) => step(e, 'square')}
        className="relative h-36 cursor-crosshair touch-none rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{
          background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hsvToHex(hsv[0], 1, 1)})`,
        }}
      >
        <span
          className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.5)]"
          style={{
            left: `${hsv[1] * 100}%`,
            top: `${(1 - hsv[2]) * 100}%`,
            background: value,
          }}
        />
      </div>
      <div
        {...hue}
        role="slider"
        tabIndex={0}
        aria-label="Hue"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv[0])}
        onKeyDown={(e) => step(e, 'hue')}
        className="relative h-3 cursor-pointer touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{
          background:
            'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)',
        }}
      >
        <span
          className="pointer-events-none absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.5)]"
          style={{
            left: `${(hsv[0] / 360) * 100}%`,
            background: hsvToHex(hsv[0], 1, 1),
          }}
        />
      </div>

      <div className="flex items-center gap-2">
        <span
          className="size-8 shrink-0 rounded-md border border-border"
          style={{ background: value }}
        />
        <Input
          value={text ?? value}
          aria-label="Hex code"
          spellCheck={false}
          maxLength={7}
          className="h-8 font-mono text-[12px]"
          onChange={(e) => {
            let v = e.target.value.trim()
            if (v && !v.startsWith('#')) v = `#${v}`
            setText(v)
            if (isHex(v)) onChange(v.toLowerCase())
          }}
          onBlur={() => setText(null)}
        />
        {original && original !== value ? (
          <button
            type="button"
            onClick={() => onChange(original)}
            title={`Back to ${original}`}
            className="flex h-8 shrink-0 items-center gap-1 rounded-md border border-border px-2 text-[11px] text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3" />
            Reset
          </button>
        ) : null}
      </div>

      <div>
        <div className="mb-1 text-[11px] text-muted-foreground">Shades</div>
        <div className="flex gap-1">
          {shades(value).map((c, i) => (
            <button
              key={i}
              type="button"
              aria-label={i === 2 ? `${c} (current)` : c}
              title={c}
              onClick={() => onChange(c)}
              className={cn(
                'h-6 flex-1 rounded border border-border transition-transform hover:scale-105 motion-reduce:transition-none',
                i === 2 && 'ring-2 ring-ring ring-offset-1 ring-offset-popover',
              )}
              style={{ background: c }}
            />
          ))}
        </div>
      </div>

      {suggestions?.length ? (
        <div>
          <div className="mb-1 text-[11px] text-muted-foreground">
            From this kit
          </div>
          <div className="flex flex-wrap gap-1">
            {suggestions.map((c) => (
              <button
                key={c.name + c.hex}
                type="button"
                title={`${c.name} ${c.hex}`}
                aria-label={`Use ${c.name}`}
                onClick={() => onChange(c.hex)}
                className="size-6 rounded-full border border-border transition-transform hover:scale-110 motion-reduce:transition-none"
                style={{ background: c.hex }}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

/** A swatch that opens the color panel in a popover. */
export function ColorSwatchPicker({
  value,
  label,
  title,
  description,
  suggestions,
  onChange,
  className,
  children,
}: {
  value: string
  /** The accessible name, e.g. "Accent color". */
  label: string
  /** The popover's heading. */
  title?: string
  description?: React.ReactNode
  suggestions?: { hex: string; name: string }[]
  onChange: (hex: string) => void
  className?: string
  children?: React.ReactNode
}) {
  const [original, setOriginal] = React.useState(value)
  return (
    <Popover onOpenChange={(open) => open && setOriginal(value)}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          title={title ? `${title} · ${value}` : value}
          className={cn(
            'shrink-0 cursor-pointer rounded-full border border-border transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none',
            className,
          )}
          style={{ background: value }}
        >
          {children}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-3">
        {title ? (
          <div className="mb-2">
            <div className="text-[13px] font-medium">{title}</div>
            {description ? (
              <div className="text-[11px] leading-snug text-muted-foreground">
                {description}
              </div>
            ) : null}
          </div>
        ) : null}
        <ColorPanel
          value={value}
          original={original}
          suggestions={suggestions?.filter((s) => s.hex !== value)}
          onChange={onChange}
        />
      </PopoverContent>
    </Popover>
  )
}
