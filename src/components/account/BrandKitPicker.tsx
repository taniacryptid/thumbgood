import { Check, Pencil, Plus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { BrandKit } from '@/lib/brand/kit'
import { LogoPreview } from './BrandKitEditor'

const SWATCHES = ['black', 'ink', 'red', 'teal', 'cobalt', 'white'] as const

function KitRow({
  kit,
  active,
  example,
  onClick,
}: {
  kit: BrandKit
  active: boolean
  /** The built-in example kit. */
  example?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg border border-border p-2 text-left transition-colors hover:border-foreground aria-pressed:border-foreground motion-reduce:transition-none"
    >
      <span
        className="flex size-10 shrink-0 items-center justify-center rounded-md p-1.5"
        style={{ background: kit.palette.black }}
      >
        <LogoPreview
          art={kit.logo.mark}
          color={kit.palette.white}
          className="block size-full"
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[13px] font-medium">{kit.name}</span>
          {example ? (
            <span className="shrink-0 rounded-full border border-border px-1.5 text-[10px] text-muted-foreground">
              Example
            </span>
          ) : null}
        </span>
        <span className="mt-1 flex gap-1">
          {SWATCHES.map((k) => (
            <span
              key={k}
              className="size-3 rounded-full border border-white/15"
              style={{ background: kit.palette[k] }}
            />
          ))}
        </span>
      </span>
      {active ? <Check className="size-4 shrink-0 text-primary" /> : null}
    </button>
  )
}

/** The Start step's brand choice: the starter kit, saved kits, and New. */
export function BrandKitPicker({
  starter,
  kits,
  active,
  signedIn,
  onUse,
  onEdit,
  onNew,
  onSignIn,
}: {
  starter: BrandKit
  kits: BrandKit[]
  active: BrandKit
  signedIn: boolean
  onUse: (kit: BrandKit) => void
  onEdit: () => void
  onNew: () => void
  onSignIn: () => void
}) {
  // An unsaved kit (being tried out) is listed too, so it can be edited.
  const listed = [starter, ...kits]
  const all = listed.some((k) => k.id === active.id)
    ? listed
    : [active, ...listed]
  return (
    <div className="space-y-2">
      {all.map((k) => (
        <KitRow
          key={k.id}
          kit={k}
          active={k.id === active.id}
          example={k.id === starter.id}
          onClick={() => onUse(k)}
        />
      ))}
      <div className="flex flex-wrap gap-1.5 pt-1">
        <Button
          variant="outline"
          size="xs"
          className="rounded-full"
          onClick={onEdit}
        >
          <Pencil />
          {active.id === starter.id ? 'Make it yours' : `Edit ${active.name}`}
        </Button>
        <Button
          variant="outline"
          size="xs"
          className="rounded-full"
          onClick={onNew}
        >
          <Plus />
          New brand kit
        </Button>
      </div>
      {!signedIn ? (
        <p className="text-[11px] leading-snug text-muted-foreground">
          The example kit shows what a brand kit holds: logo, colors, fonts,
          starting text and saved people.{' '}
          <button
            type="button"
            onClick={onSignIn}
            className="text-foreground underline-offset-2 hover:underline"
          >
            Sign in
          </button>{' '}
          to save brand kits; you can try one without.
        </p>
      ) : null}
    </div>
  )
}
