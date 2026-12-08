import { Moon, Sun, SunMoon } from 'lucide-react'

import { applyTheme, useTheme, type Theme } from '@/lib/ui/theme'
import { cn } from '@/lib/utils'

const OPTIONS: ReadonlyArray<{
  value: Theme
  label: string
  Icon: typeof Moon
}> = [
  { value: 'paper', label: 'Paper (light)', Icon: Sun },
  { value: 'midnight', label: 'Midnight (in between)', Icon: SunMoon },
  { value: 'arcade', label: 'Arcade (dark)', Icon: Moon },
]

/** Light, middle and dark themes for the editor's own UI. */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useTheme()
  return (
    <div
      className={cn(
        'inline-flex items-center rounded-full border border-border bg-background p-0.5',
        className,
      )}
    >
      <div
        role="radiogroup"
        aria-label="Color theme"
        className="flex items-center gap-0.5"
      >
        {OPTIONS.map(({ value, label, Icon }) => {
          const on = theme === value
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={label}
              title={label}
              onClick={() => applyTheme(value)}
              className={cn(
                'flex size-7 items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                on
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              <Icon className="size-3.5" aria-hidden />
            </button>
          )
        })}
      </div>
    </div>
  )
}
