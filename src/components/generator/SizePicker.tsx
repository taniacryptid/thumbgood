import * as React from 'react'

import {
  FORMATS,
  type FormatKey,
  type RatioGroup,
  type RatioKey,
} from '@/lib/template/formats'
import { cn } from '@/lib/utils'

/** A small outline in the ratio's shape. */
export function RatioIcon({
  w,
  h,
  size = 14,
  className,
}: {
  w: number
  h: number
  size?: number
  className?: string
}) {
  const k = size / Math.max(w, h)
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-block shrink-0 rounded-[2px] border-[1.5px] border-current',
        className,
      )}
      style={{ width: Math.round(w * k), height: Math.round(h * k) }}
    />
  )
}

/**
 * Picks the size to edit: one row of aspect ratios. The selected ratio opens
 * up to show its sizes when it has more than one. Going back to a ratio
 * returns to the size last picked in it. Only the ratios passed in are
 * offered, so each kind shows just its own sizes.
 */
export function SizePicker({
  value,
  ratios,
  onChange,
  className,
}: {
  value: FormatKey
  ratios: RatioGroup[]
  onChange: (key: FormatKey) => void
  className?: string
}) {
  const current = ratios.find((r) => r.formats.includes(value)) ?? ratios[0]
  const [lastPicked, setLastPicked] = React.useState<
    Partial<Record<RatioKey, FormatKey>>
  >({})

  const pickRatio = (group: RatioGroup) => {
    if (group.key === current.key) return
    setLastPicked((prev) => ({ ...prev, [current.key]: value }))
    const remembered = lastPicked[group.key]
    onChange(
      remembered && group.formats.includes(remembered)
        ? remembered
        : group.formats[0],
    )
  }

  return (
    <div
      role="group"
      aria-label="Size"
      className={cn(
        'flex flex-wrap items-center justify-center gap-1.5',
        className,
      )}
    >
      {ratios.map((r) => {
        const active = r.key === current.key
        const ratioButton = (
          <button
            type="button"
            aria-pressed={active}
            title={`${r.name}: ${r.formats.map((k) => FORMATS[k].label).join(', ')}`}
            onClick={() => pickRatio(r)}
            className={cn(
              'flex h-8 items-center gap-2 rounded-full px-3 text-[13px] transition-colors motion-reduce:transition-none',
              active
                ? 'bg-foreground text-background'
                : 'border border-border hover:border-foreground',
            )}
          >
            <RatioIcon w={r.w} h={r.h} />
            <span className="font-mono text-[12px]">{r.key}</span>
            {active && r.formats.length > 1 ? null : (
              <span
                className={cn(
                  'hidden sm:inline',
                  active ? 'opacity-80' : 'opacity-60',
                )}
              >
                {r.formats.length === 1 && FORMATS[r.formats[0]].label !== r.key
                  ? FORMATS[r.formats[0]].label
                  : r.name}
              </span>
            )}
          </button>
        )
        if (!active || r.formats.length < 2) {
          return <React.Fragment key={r.key}>{ratioButton}</React.Fragment>
        }
        return (
          <div
            key={r.key}
            role="group"
            aria-label={`Sizes in ${r.key}`}
            className="flex h-8 items-center gap-0.5 rounded-full border border-foreground p-0.5"
          >
            {ratioButton}
            {r.formats.map((key) => {
              const f = FORMATS[key]
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={key === value}
                  title={`${f.usage}, ${f.w}×${f.h}`}
                  onClick={() => {
                    setLastPicked((prev) => ({ ...prev, [r.key]: key }))
                    onChange(key)
                  }}
                  className="h-full rounded-full px-2.5 text-[12px] text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground motion-reduce:transition-none"
                >
                  {f.label}
                </button>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
