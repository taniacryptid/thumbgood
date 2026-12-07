import * as React from 'react'

import { TEXT_DARK, TEXT_LIGHT } from '@/lib/template/brand'
import { FONT_SANS } from '@/lib/template/draw'
import {
  GRADIENT_PRESETS,
  describeGradient,
  paintGradientSwatch,
  pickTone,
} from '@/lib/template/gradient'

const SIZE = 84

/** A preset swatch with "Aa" in the text color that reads best on it. */
function Swatch({ index, fontsReady }: { index: number; fontsReady: boolean }) {
  const ref = React.useRef<HTMLCanvasElement>(null)
  // Presets are rebuilt when the brand kit changes, so this follows it.
  const g = GRADIENT_PRESETS[index]
  React.useEffect(() => {
    const c = ref.current
    if (!c) return
    paintGradientSwatch(c, g)
    const tone = pickTone(g, 1, [{ box: [0.26, 0.33, 0.74, 0.64], need: 1 }], 0)
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = tone === 'light' ? TEXT_LIGHT : TEXT_DARK
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.font = `500 30px ${FONT_SANS}`
    ctx.fillText('Aa', SIZE / 2, SIZE / 2 + 11)
  }, [g, fontsReady])
  return (
    <canvas
      ref={ref}
      width={SIZE}
      height={SIZE}
      className="block aspect-square w-full rounded-md"
    />
  )
}

/**
 * The brand gradient presets (presetParts in gradient.ts). `value` is
 * the selected preset, or -1 when the gradient has been edited.
 */
export function GradientPicker({
  value,
  onChange,
  labelledBy,
  fontsReady,
}: {
  value: number
  onChange: (index: number) => void
  labelledBy: string
  fontsReady: boolean
}) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className="grid grid-cols-6 gap-1.5"
    >
      {GRADIENT_PRESETS.map((_, i) => {
        const label = describeGradient(i)
        return (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={`Gradient ${label}`}
            title={label}
            onClick={() => onChange(i)}
            className="rounded-md ring-offset-2 ring-offset-card transition-shadow hover:ring-1 hover:ring-muted-foreground aria-checked:ring-2 aria-checked:ring-foreground motion-reduce:transition-none"
          >
            <Swatch index={i} fontsReady={fontsReady} />
          </button>
        )
      })}
    </div>
  )
}
