import { ArrowLeft, ArrowRight } from 'lucide-react'

import { Button } from '@/components/ui/button'

/**
 * The sidebar's steps, in the order a graphic gets made: pick the brand and
 * what it's for, fill in the words and people, place things, style them,
 * then check and export. Every step can be opened at any time.
 */
export const STEPS = [
  { id: 'start', label: 'Start', hint: 'Brand kit, kind of graphic, template' },
  { id: 'content', label: 'Content', hint: 'Words and people' },
  { id: 'layout', label: 'Layout', hint: 'Where everything goes' },
  { id: 'style', label: 'Style', hint: 'Background, type, logo and colors' },
  { id: 'export', label: 'Export', hint: 'Check, download and save' },
] as const

export type Step = (typeof STEPS)[number]['id']

export function StepNav({
  step,
  onChange,
}: {
  step: Step
  onChange: (s: Step) => void
}) {
  return (
    <nav
      aria-label="Steps"
      className="sticky top-0 z-10 -mx-4 border-b border-border bg-card px-4 pt-3 sm:-mx-5 sm:px-5"
    >
      <ol className="flex">
        {STEPS.map((s, i) => (
          <li key={s.id} className="flex-1">
            <button
              type="button"
              aria-current={s.id === step ? 'step' : undefined}
              title={s.hint}
              onClick={() => onChange(s.id)}
              className="group flex w-full flex-col items-center gap-1 border-b-2 border-transparent pb-2 text-[11px] text-muted-foreground transition-colors hover:text-foreground aria-[current=step]:border-primary aria-[current=step]:text-foreground motion-reduce:transition-none"
            >
              <span className="flex size-5 items-center justify-center rounded-full border border-border font-mono text-[10px] group-aria-[current=step]:border-primary group-aria-[current=step]:bg-primary group-aria-[current=step]:text-primary-foreground">
                {i + 1}
              </span>
              {s.label}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** Back and next, at the bottom of each step. */
export function StepFooter({
  step,
  onChange,
}: {
  step: Step
  onChange: (s: Step) => void
}) {
  const i = STEPS.findIndex((s) => s.id === step)
  const prev = STEPS[i - 1]
  const next = STEPS[i + 1]
  return (
    <div className="flex items-center justify-between gap-2 py-5">
      {prev ? (
        <Button
          variant="ghost"
          size="sm"
          className="rounded-full"
          onClick={() => onChange(prev.id)}
        >
          <ArrowLeft />
          {prev.label}
        </Button>
      ) : (
        <span />
      )}
      {next ? (
        <Button
          variant="outline"
          size="sm"
          className="rounded-full"
          onClick={() => onChange(next.id)}
        >
          Next: {next.label}
          <ArrowRight />
        </Button>
      ) : null}
    </div>
  )
}
