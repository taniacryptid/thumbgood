import { Check, Pencil, Plus, Shield } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { isExample, kitColors, type BrandKit } from '@/lib/brand/kit'
import { contrast } from '@/lib/template/brand'
import { presetsFor } from '@/lib/template/gradient'
import { LogoPreview } from './BrandKitEditor'

/**
 * A kit's icon: its logo on a sketch of its default background, in its
 * accent (or its light or dark color when the accent doesn't show there).
 */
function kitIcon(kit: BrandKit) {
  const [base, glow, end] = presetsFor(kit)[0].colors
  const mark =
    [kit.palette.red, kit.palette.white, kit.palette.black].find(
      (c) => contrast(c, base) >= 3,
    ) ?? kit.palette.white
  return {
    background: `radial-gradient(circle at 80% 90%, ${glow} 0%, transparent 60%), linear-gradient(180deg, ${base} 35%, ${end})`,
    mark,
  }
}

function KitRow({
  kit,
  active,
  example,
  onClick,
}: {
  kit: BrandKit
  active: boolean
  /** One of the built-in example kits. */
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
        style={{ background: kitIcon(kit).background }}
      >
        <LogoPreview
          art={kit.logo.mark}
          color={kitIcon(kit).mark}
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
          {kitColors(kit).map((k) => (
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

/** The Start step's brand choice: the example kits, saved kits, and New. */
export function BrandKitPicker({
  examples,
  kits,
  active,
  signedIn,
  onUse,
  onEdit,
  onEditExample,
  onNew,
  onSignIn,
}: {
  examples: BrandKit[]
  kits: BrandKit[]
  active: BrandKit
  signedIn: boolean
  onUse: (kit: BrandKit) => void
  onEdit: () => void
  /** Admins only: edit the example kit in use, for everyone. */
  onEditExample?: () => void
  onNew: () => void
  onSignIn: () => void
}) {
  // An unsaved kit (being tried out) is listed too, so it can be edited.
  const listed = [...examples, ...kits]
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
          example={isExample(k)}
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
          {isExample(active) ? 'Make it yours' : `Edit ${active.name}`}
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
        {onEditExample && isExample(active) ? (
          <Button
            variant="outline"
            size="xs"
            className="rounded-full"
            onClick={onEditExample}
            title="Admin: change this example kit for everyone"
          >
            <Shield />
            Edit example for everyone
          </Button>
        ) : null}
      </div>
      {!signedIn ? (
        <p className="text-[11px] leading-snug text-muted-foreground">
          The three example kits (Paper, Midnight and Arcade) show what a brand
          kit holds: logo, colors, fonts, starting text and saved people.{' '}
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
