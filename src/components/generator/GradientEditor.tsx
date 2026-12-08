import * as React from 'react'
import { Check, Shuffle, Sparkles, TriangleAlert } from 'lucide-react'

import { RangeRow, Segmented } from '@/components/generator/controls'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  GRADIENT_MODES,
  TAPE_STYLES,
  PALETTE_SWATCHES,
  colorName,
  isOnBrand,
  normalizeColor,
  type GradientMode,
  type GradientSpec,
} from '@/lib/template/gradient'
import { kitColors } from '@/lib/brand/kit'
import { getBrand } from '@/lib/template/brand'

const fixed = (v: number) => v.toFixed(2)
const degrees = (v: number) => `${Math.round(v)}°`

/** Picks one of the kit's colors, or a hex value. */
function ColorButton({
  value,
  label,
  onChange,
}: {
  value: string
  label: string
  onChange: (hex: string) => void
}) {
  const [hex, setHex] = React.useState(value)
  // Follow changes made elsewhere, such as picking a swatch or a preset.
  const [shown, setShown] = React.useState(value)
  if (shown !== value) {
    setShown(value)
    setHex(value)
  }
  const name = colorName(value)
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${label}: ${name}. Change color`}
          className="size-8 shrink-0 rounded-md border border-border ring-offset-2 ring-offset-card hover:ring-1 hover:ring-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          style={{ background: value }}
        />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-3">
        <div
          role="group"
          aria-label="Brand colors"
          className="grid grid-cols-6 gap-1.5"
        >
          {PALETTE_SWATCHES.filter((c) =>
            kitColors(getBrand()).includes(c.key),
          ).map((c) => (
            <button
              key={c.key}
              type="button"
              title={c.name}
              aria-label={c.name}
              aria-pressed={c.hex === value}
              onClick={() => onChange(c.hex)}
              className="aspect-square rounded-md border border-border ring-offset-2 ring-offset-popover aria-pressed:ring-2 aria-pressed:ring-foreground"
              style={{ background: c.hex }}
            />
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <Input
            aria-label="Hex color"
            value={hex}
            spellCheck={false}
            className="h-8 w-28 font-mono text-xs"
            onChange={(e) => {
              setHex(e.target.value)
              const v = normalizeColor(e.target.value)
              if (v && /^#?[0-9a-f]{6}$/i.test(e.target.value.trim())) {
                onChange(v)
              }
            }}
          />
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
            {name}
          </span>
        </div>
      </PopoverContent>
    </Popover>
  )
}

interface Param {
  key: 'angle' | 'sizeX' | 'sizeY' | 'amp' | 'freq'
  label: string
  min: number
  max: number
  step: number
  modes: GradientMode[]
  format?: (v: number) => string
}

const MODE_PARAMS: Param[] = [
  {
    key: 'angle',
    label: 'Angle',
    min: -180,
    max: 180,
    step: 1,
    modes: ['linear', 'flow', 'wave'],
    format: degrees,
  },
  {
    key: 'sizeX',
    label: 'Width',
    min: 0.15,
    max: 1.6,
    step: 0.01,
    modes: ['radial'],
  },
  {
    key: 'sizeY',
    label: 'Height',
    min: 0.15,
    max: 1.6,
    step: 0.01,
    modes: ['radial'],
  },
  {
    key: 'amp',
    label: 'Amplitude',
    min: 0,
    max: 0.4,
    step: 0.005,
    modes: ['flow', 'wave'],
  },
  {
    key: 'freq',
    label: 'Frequency',
    min: 0.3,
    max: 12,
    step: 0.1,
    modes: ['flow', 'wave'],
  },
]

/** The generator's Gradient panel: mode, three colors and their stops, and shape. */
export function GradientEditor({
  spec,
  onChange,
  onShuffle,
}: {
  spec: GradientSpec
  onChange: (spec: GradientSpec) => void
  onShuffle: () => void
}) {
  const mesh = spec.mode === 'mesh'
  const set = (patch: Partial<GradientSpec>) => onChange({ ...spec, ...patch })
  const onBrand = isOnBrand(spec.colors)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Segmented<GradientMode>
          label="Gradient mode"
          value={spec.mode}
          onChange={(mode) => set({ mode })}
          options={GRADIENT_MODES}
        />
      </div>

      <div className="space-y-2">
        {spec.colors.map((c, i) => {
          const role = mesh ? (i ? `Glow ${i}` : 'Base') : `Stop ${i + 1}`
          const setColor = (hex: string) => {
            const colors = [...spec.colors] as GradientSpec['colors']
            colors[i] = hex
            set({ colors })
          }
          let slider: React.ReactNode = <span />
          if (!(mesh && i === 0)) {
            const value = mesh ? spec.radii[i - 1] : spec.stops[i]
            const [min, max] = mesh ? [0.05, 1.2] : [-0.2, 1.5]
            slider = (
              <>
                <input
                  type="range"
                  className="brand-range"
                  min={min}
                  max={max}
                  step={0.005}
                  value={value}
                  aria-label={
                    mesh ? `Glow ${i} size` : `Stop ${i + 1} position`
                  }
                  onChange={(e) => {
                    const v = Number(e.target.value)
                    if (mesh) {
                      const radii = [...spec.radii] as GradientSpec['radii']
                      radii[i - 1] = v
                      set({ radii })
                    } else {
                      const stops = [...spec.stops] as GradientSpec['stops']
                      stops[i] = v
                      set({ stops })
                    }
                  }}
                />
                <output className="text-right font-mono text-[11px] text-muted-foreground">
                  {fixed(value)}
                </output>
              </>
            )
          }
          return (
            <div
              key={i}
              className="grid grid-cols-[32px_76px_minmax(0,1fr)_36px] items-center gap-2.5"
            >
              <ColorButton value={c} label={role} onChange={setColor} />
              <div className="min-w-0 text-[13px] leading-tight">
                <div className="truncate">{colorName(c)}</div>
                <div className="text-[11px] text-muted-foreground">{role}</div>
              </div>
              {slider}
            </div>
          )
        })}
      </div>

      <p
        className={
          onBrand
            ? 'flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground'
            : 'flex items-start gap-1.5 text-[11px] leading-snug text-warning'
        }
      >
        {onBrand ? (
          <Check className="mt-px size-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <TriangleAlert
            className="mt-px size-3.5 shrink-0"
            aria-hidden="true"
          />
        )}
        {onBrand
          ? 'On brand: these colors are one of the approved trios from the presets.'
          : 'Off brand: these three colors aren’t an approved trio. Pick a preset or Shuffle to get back on brand.'}
      </p>

      {spec.mode === 'mesh' ? (
        <p className="text-[11px] leading-snug text-muted-foreground">
          Drag the glow points on the preview to move them. The sliders set each
          glow’s size.
        </p>
      ) : null}
      {spec.mode === 'radial' ? (
        <p className="text-[11px] leading-snug text-muted-foreground">
          Drag the point on the preview to move the center.
        </p>
      ) : null}

      <div className="space-y-1">
        {MODE_PARAMS.filter((p) => p.modes.includes(spec.mode)).map((p) => (
          <RangeRow
            key={p.key}
            id={`gradient-${p.key}`}
            label={p.label}
            value={spec[p.key]}
            min={p.min}
            max={p.max}
            step={p.step}
            format={p.format ?? fixed}
            onChange={(v) => set({ [p.key]: v })}
          />
        ))}
      </div>

      <Button
        variant="outline"
        size="xs"
        className="rounded-full"
        title="A random gradient from the approved color trios"
        onClick={onShuffle}
      >
        <Shuffle />
        Shuffle
      </Button>
    </div>
  )
}

/** The generator's Texture and motion panel. */
export function TextureEditor({
  spec,
  onChange,
}: {
  spec: GradientSpec
  onChange: (spec: GradientSpec) => void
}) {
  const set = (patch: Partial<GradientSpec>) => onChange({ ...spec, ...patch })
  const rows: {
    key: 'warp' | 'warpScale' | 'grain' | 'motion' | 'loop'
    label: string
    min: number
    max: number
    step: number
    format?: (v: number) => string
  }[] = [
    { key: 'warp', label: 'Warp', min: 0, max: 0.4, step: 0.005 },
    { key: 'warpScale', label: 'Warp scale', min: 0.3, max: 5, step: 0.05 },
    { key: 'grain', label: 'Grain', min: 0, max: 0.25, step: 0.005 },
    { key: 'motion', label: 'Motion', min: 0, max: 1.5, step: 0.01 },
    {
      key: 'loop',
      label: 'Loop',
      min: 3,
      max: 20,
      step: 0.5,
      format: (v) => `${v}s`,
    },
  ]
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        {rows.map((r) => (
          <RangeRow
            key={r.key}
            id={`texture-${r.key}`}
            label={r.label}
            value={spec[r.key]}
            min={r.min}
            max={r.max}
            step={r.step}
            format={r.format ?? ((v) => (v < 0.1 ? v.toFixed(3) : fixed(v)))}
            onChange={(v) => set({ [r.key]: v })}
          />
        ))}
      </div>
      <div className="space-y-1.5">
        <div className="text-[12px] text-muted-foreground">Tape stripes</div>
        <Segmented
          label="Tape stripes"
          value={String(spec.tape)}
          options={TAPE_STYLES.map((t) => ({
            value: String(t.value),
            label: t.label,
          }))}
          onChange={(v) => set({ tape: Number(v) })}
        />
        {spec.tape ? (
          <div className="space-y-1 pt-1">
            <RangeRow
              id="tape-at"
              label="Position"
              value={spec.tapeAt}
              min={0}
              max={1}
              step={0.01}
              format={(v) => `${Math.round((v - 0.5) * 200)}`}
              onChange={(v) => set({ tapeAt: v })}
            />
            <RangeRow
              id="tape-angle"
              label="Tilt"
              value={spec.tapeAngle}
              min={-45}
              max={45}
              step={1}
              format={degrees}
              onChange={(v) => set({ tapeAngle: v })}
            />
            <RangeRow
              id="tape-size"
              label="Thickness"
              value={spec.tapeSize}
              min={0.4}
              max={2}
              step={0.05}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => set({ tapeSize: v })}
            />
            <button
              type="button"
              className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
              onClick={() => set({ tapeAngle: 0, tapeSize: 1, tapeAt: 0.5 })}
            >
              Reset stripes
            </button>
          </div>
        ) : null}
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">
        Motion and Loop set how the gradient moves when the preview plays and in
        the video loop. Still images use the frame shown in the preview.
      </p>
      <Button
        variant="outline"
        size="xs"
        className="rounded-full"
        title="A new noise pattern for the warp and grain"
        onClick={() => set({ seed: Math.round(Math.random() * 10000) / 100 })}
      >
        <Sparkles />
        New pattern
      </Button>
    </div>
  )
}
