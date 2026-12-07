import * as React from 'react'

import { Switch } from '@/components/ui/switch'
import { LOGO_ARTWORK } from '@/brand.logo'
import { cn } from '@/lib/utils'

export function Section({
  title,
  children,
  action,
}: {
  title: string
  children: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <section className="border-b border-border py-5 last:border-b-0">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="eyebrow text-muted-foreground">{title}</h2>
        {action}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

export function RangeRow({
  id,
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  id: string
  label: string
  value: number
  min: number
  max: number
  step: number
  format: (v: number) => string
  onChange: (v: number) => void
}) {
  return (
    <div className="grid grid-cols-[88px_minmax(0,1fr)_44px] items-center gap-3">
      <label htmlFor={id} className="text-[13px] text-muted-foreground">
        {label}
      </label>
      <input
        id={id}
        type="range"
        className="brand-range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <output
        htmlFor={id}
        className="text-right font-mono text-[11px] text-muted-foreground"
      >
        {format(value)}
      </output>
    </div>
  )
}

export function ToggleRow({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string
  label: string
  hint?: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className="cursor-pointer text-[13px] leading-snug">
        {label}
        {hint ? (
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {hint}
          </span>
        ) : null}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string
  value: T
  options: { value: T; label: React.ReactNode; title?: string }[]
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('flex flex-wrap gap-1.5', className)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className="h-8 rounded-full border border-border px-3 text-[13px] transition-colors hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background motion-reduce:transition-none"
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** The app's own mark (the starter sparkle), in the current text color. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${LOGO_ARTWORK.mark.width} ${LOGO_ARTWORK.mark.height}`}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path fill="currentColor" d={LOGO_ARTWORK.mark.path} />
    </svg>
  )
}
