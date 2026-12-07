import * as React from 'react'
import { Download } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { RatioIcon } from '@/components/generator/SizePicker'
import {
  FORMATS,
  type FormatKey,
  type RatioGroup,
} from '@/lib/template/formats'
import { renderTemplate } from '@/lib/template/render'
import type { DesignState, PhotoAsset } from '@/lib/template/state'
import { cn } from '@/lib/utils'

/** Every thumbnail is this tall, so the strip stays one small row. */
const THUMB_H = 56

function Thumb({
  format,
  design,
  photos,
  fontsReady,
  time,
}: {
  format: FormatKey
  design: DesignState
  photos: Record<string, PhotoAsset | undefined>
  fontsReady: boolean
  time: number
}) {
  const ref = React.useRef<HTMLCanvasElement>(null)
  const f = FORMATS[format]
  const w = Math.round((THUMB_H * f.w) / f.h)
  React.useEffect(() => {
    const c = ref.current
    if (!c) return
    // Thumbnails can lag the main preview slightly; batch rapid edits.
    const timer = window.setTimeout(() => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      c.width = Math.round(w * dpr)
      c.height = Math.round(THUMB_H * dpr)
      const ctx = c.getContext('2d')
      if (ctx)
        renderTemplate(ctx, format, design, {
          scale: c.width / f.w,
          photos,
          t: time,
        })
    }, 160)
    return () => window.clearTimeout(timer)
  }, [format, design, photos, fontsReady, time, f.w, w])
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="block rounded-[3px]"
      style={{ width: w, height: THUMB_H }}
    />
  )
}

/**
 * Every size as a small live thumbnail, in one row under the canvas,
 * grouped by ratio. Clicking one makes it the size being edited; Download
 * all sizes sits at the end.
 */
export function SizesRail({
  active,
  design,
  photos,
  fontsReady,
  exporting,
  onSelect,
  onDownloadAll,
  time,
  ratios,
}: {
  time: number
  /** The sizes to show, grouped by ratio. */
  ratios: RatioGroup[]
  active: FormatKey
  design: DesignState
  photos: Record<string, PhotoAsset | undefined>
  fontsReady: boolean
  exporting: FormatKey | 'all' | null
  onSelect: (f: FormatKey) => void
  onDownloadAll: () => void
}) {
  const count = ratios.flatMap((r) => r.formats).length
  return (
    <nav
      aria-label="All sizes"
      className="w-full max-w-full overflow-x-auto rounded-xl border border-border bg-card/70 px-3 pt-2 pb-2.5"
    >
      <div className="flex w-max items-end gap-4">
        {ratios.map((group) => (
          <section
            key={group.key}
            aria-label={`${group.key} ${group.name}`}
            className="shrink-0"
          >
            <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <RatioIcon w={group.w} h={group.h} size={10} />
              <span className="font-mono">{group.key}</span>
            </h3>
            <ul className="flex items-end gap-2">
              {group.formats.map((key) => {
                const f = FORMATS[key]
                const isActive = key === active
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => onSelect(key)}
                      aria-pressed={isActive}
                      aria-label={`Edit ${f.label}, ${f.w} by ${f.h}`}
                      title={`${f.label} · ${f.w}×${f.h} · ${f.usage}`}
                      className="group block text-left"
                    >
                      <span
                        className={cn(
                          'block rounded-[5px] outline-2 outline-offset-2 transition-[outline-color,opacity] motion-reduce:transition-none',
                          isActive
                            ? 'outline-primary'
                            : 'opacity-70 outline-transparent group-hover:opacity-100 group-hover:outline-border',
                        )}
                      >
                        <Thumb
                          format={key}
                          design={design}
                          photos={photos}
                          fontsReady={fontsReady}
                          time={time}
                        />
                      </span>
                      <span
                        className={cn(
                          'mt-1.5 block max-w-24 truncate text-[11px]',
                          isActive
                            ? 'text-foreground'
                            : 'text-muted-foreground group-hover:text-foreground',
                        )}
                      >
                        {f.label}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        {count > 1 ? (
          <Button
            size="sm"
            variant="outline"
            className="mb-5 shrink-0 rounded-full"
            disabled={exporting !== null}
            onClick={onDownloadAll}
          >
            <Download />
            {exporting === 'all' ? 'Preparing…' : `Download all ${count}`}
          </Button>
        ) : null}
      </div>
    </nav>
  )
}
