import * as React from 'react'

import type {
  DesignKind,
  HeadshotStyle,
  ThumbLook,
  WideLayout,
} from '@/lib/template/state'
import { cn } from '@/lib/utils'

/**
 * A choice shown as small cards, each with a diagram of what it makes, so
 * layouts can be picked by eye instead of from a description.
 */
export function OptionCards<T extends string>({
  label,
  value,
  options,
  onChange,
  columns = 3,
}: {
  label: string
  value: T
  options: {
    value: T
    label: string
    hint?: string
    diagram: React.ReactNode
  }[]
  onChange: (v: T) => void
  columns?: 2 | 3 | 4 | 5
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'grid gap-1.5',
        columns === 2 && 'grid-cols-2',
        columns === 3 && 'grid-cols-3',
        columns === 4 && 'grid-cols-4',
        columns === 5 && 'grid-cols-5',
      )}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.hint}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className="group flex min-w-0 flex-col items-center gap-1.5 rounded-lg border border-border bg-background/40 px-1 pt-2 pb-1.5 text-muted-foreground transition-colors hover:border-foreground/60 hover:text-foreground aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-foreground motion-reduce:transition-none"
        >
          <span className="block w-full text-current group-aria-pressed:text-primary">
            {o.diagram}
          </span>
          <span className="line-clamp-2 w-full text-center text-[11px] leading-tight text-balance">
            {o.label}
          </span>
        </button>
      ))}
    </div>
  )
}

/* ---------- Diagrams ---------- */

function Board({
  children,
  w = 64,
  h = 40,
}: {
  children: React.ReactNode
  w?: number
  h?: number
}) {
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      focusable="false"
      className="mx-auto block h-9 w-auto max-w-full"
    >
      <rect
        x="0.75"
        y="0.75"
        width={w - 1.5}
        height={h - 1.5}
        rx="3"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />
      {children}
    </svg>
  )
}

/** A head-and-shoulders silhouette standing on `bottom`. */
function Person({
  cx,
  bottom,
  s = 1,
  opacity = 0.9,
}: {
  cx: number
  bottom: number
  s?: number
  opacity?: number
}) {
  const r = 4 * s
  const headY = bottom - 13 * s
  return (
    <g fill="currentColor" fillOpacity={opacity}>
      <circle cx={cx} cy={headY} r={r} />
      <path
        d={`M${cx - 8 * s} ${bottom}C${cx - 8 * s} ${bottom - 6 * s} ${cx - 5 * s} ${bottom - 7.5 * s} ${cx} ${bottom - 7.5 * s}C${cx + 5 * s} ${bottom - 7.5 * s} ${cx + 8 * s} ${bottom - 6 * s} ${cx + 8 * s} ${bottom}Z`}
      />
    </g>
  )
}

function Bars({
  x,
  y,
  widths,
  anchor = 'start',
}: {
  x: number
  y: number
  widths: number[]
  anchor?: 'start' | 'middle'
}) {
  return (
    <g fill="currentColor">
      {widths.map((w, i) => (
        <rect
          key={i}
          x={anchor === 'middle' ? x - w / 2 : x}
          y={y + i * 5}
          width={w}
          height={i === 0 ? 2 : 3.2}
          rx="1"
          fillOpacity={i === 0 ? 0.5 : 0.85}
        />
      ))}
    </g>
  )
}

function Ring({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="currentColor" fillOpacity="0.18" />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <circle
        cx={cx}
        cy={cy - r * 0.15}
        r={r * 0.36}
        fill="currentColor"
        fillOpacity="0.8"
      />
    </g>
  )
}

export const KIND_DIAGRAMS: Record<DesignKind, React.ReactNode> = {
  event: (
    <Board>
      <Bars x={6} y={8} widths={[12, 22, 18]} />
      <Person cx={42} bottom={39.25} s={1.05} />
      <Person cx={55} bottom={39.25} s={1.05} />
    </Board>
  ),
  showcase: (
    <Board>
      <rect
        x="16"
        y="5"
        width="32"
        height="11"
        rx="2"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1"
      />
      <Ring cx={12} cy={28} r={6} />
      <Ring cx={25} cy={26} r={6} />
      <Ring cx={39} cy={28} r={6} />
      <Ring cx={52} cy={26} r={6} />
    </Board>
  ),
  cover: (
    <Board w={40} h={40}>
      <rect
        x="30"
        y="5"
        width="5"
        height="2"
        rx="1"
        fill="currentColor"
        fillOpacity="0.5"
      />
      <g fill="currentColor">
        <rect x="5" y="19" width="10" height="2" rx="1" fillOpacity="0.5" />
        <rect x="5" y="24" width="28" height="5" rx="1.5" />
        <rect x="5" y="31" width="20" height="5" rx="1.5" />
      </g>
    </Board>
  ),
  thumbnail: (
    <Board>
      <path
        d="M32 6 Q33.5 14.5 42 16 Q33.5 17.5 32 26 Q30.5 17.5 22 16 Q30.5 14.5 32 6 Z"
        fill="currentColor"
        fillOpacity="0.2"
      />
      <Person cx={32} bottom={39.25} s={1.6} />
      <BigHeadline />
    </Board>
  ),
}

/** A thumbnail's big two-line headline, with a highlight chip. */
function BigHeadline() {
  return (
    <g fill="currentColor">
      <rect x="15" y="27" width="34" height="4.5" rx="1" />
      <rect
        x="21"
        y="33"
        width="22"
        height="4.5"
        rx="1.2"
        fillOpacity="0.55"
        transform="rotate(-3 32 35)"
      />
    </g>
  )
}

export const THUMB_LOOK_DIAGRAMS: Record<ThumbLook, React.ReactNode> = {
  gradient: (
    <Board>
      <rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="38.5"
        rx="3"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <path
        d="M32 6 Q33.5 14.5 42 16 Q33.5 17.5 32 26 Q30.5 17.5 22 16 Q30.5 14.5 32 6 Z"
        fill="currentColor"
        fillOpacity="0.2"
      />
      <Person cx={32} bottom={39.25} s={1.6} />
      <BigHeadline />
    </Board>
  ),
  banner: (
    <Board>
      <rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="38.5"
        rx="3"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <Person cx={28} bottom={39.25} s={1.6} />
      <rect
        x="0.75"
        y="24"
        width="62.5"
        height="10"
        fill="currentColor"
        fillOpacity="0.85"
      />
      <rect
        x="6"
        y="27"
        width="44"
        height="4"
        rx="1"
        className="fill-background"
      />
    </Board>
  ),
  portrait: (
    <Board>
      <rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="38.5"
        rx="3"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <Person cx={17} bottom={39.25} s={2.1} />
      <g fill="currentColor">
        <rect x="37" y="11" width="22" height="5" rx="1" />
        <rect x="37" y="18" width="22" height="11" rx="1.5" />
      </g>
    </Board>
  ),
}

export const HEADSHOT_DIAGRAMS: Record<HeadshotStyle, React.ReactNode> = {
  lineup: (
    <Board>
      <Bars x={6} y={6} widths={[10, 20]} />
      <Person cx={14} bottom={39.25} />
      <Person cx={32} bottom={39.25} />
      <Person cx={50} bottom={39.25} />
    </Board>
  ),
  group: (
    <Board>
      <Bars x={6} y={6} widths={[10, 20]} />
      <Person cx={21} bottom={39.25} opacity={0.55} />
      <Person cx={43} bottom={39.25} opacity={0.55} />
      <Person cx={32} bottom={39.25} s={1.2} />
    </Board>
  ),
  spotlight: (
    <Board>
      <Bars x={6} y={6} widths={[10, 20]} />
      <Person cx={46} bottom={39.25} s={1.7} />
      <Ring cx={11} cy={31} r={5} />
      <Ring cx={24} cy={31} r={5} />
    </Board>
  ),
  tiles: (
    <Board>
      <Bars x={6} y={6} widths={[10, 20]} />
      {[8, 25, 42].map((x) => (
        <g key={x}>
          <rect
            x={x}
            y="20"
            width="14"
            height="14"
            rx="3"
            fill="currentColor"
            fillOpacity="0.3"
          />
          <circle
            cx={x + 7}
            cy="25.5"
            r="3"
            fill="currentColor"
            fillOpacity="0.9"
          />
          <path
            d={`M${x + 1.5} 34C${x + 1.5} 30 ${x + 4} 29.5 ${x + 7} 29.5C${x + 10} 29.5 ${x + 12.5} 30 ${x + 12.5} 34Z`}
            fill="currentColor"
            fillOpacity="0.9"
          />
        </g>
      ))}
    </Board>
  ),
  circles: (
    <Board>
      <Bars x={32} y={6} widths={[10, 22]} anchor="middle" />
      <Ring cx={12} cy={28} r={6} />
      <Ring cx={25} cy={25} r={6} />
      <Ring cx={39} cy={28} r={6} />
      <Ring cx={52} cy={25} r={6} />
    </Board>
  ),
}

export const WIDE_DIAGRAMS: Record<WideLayout, React.ReactNode> = {
  side: (
    <Board>
      <Bars x={6} y={20} widths={[10, 22, 16]} />
      <Person cx={42} bottom={39.25} s={1.05} />
      <Person cx={55} bottom={39.25} s={1.05} />
    </Board>
  ),
  top: (
    <Board>
      <Bars x={6} y={6} widths={[10, 34]} />
      <Person cx={20} bottom={39.25} s={0.95} />
      <Person cx={44} bottom={39.25} s={0.95} />
    </Board>
  ),
}
