import {
  Check,
  LoaderCircle,
  Pencil,
  Plus,
  Save,
  Shield,
  Undo2,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  PALETTE_ROLES,
  isExample,
  kitColors,
  type BrandKit,
  type PaletteKey,
} from '@/lib/brand/kit'
import { ColorSwatchPicker } from './ColorPicker'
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

const roleOf = (k: PaletteKey) =>
  PALETTE_ROLES.find((r) => r.key === k) ?? {
    key: k,
    role: 'Background',
    hint: 'Used in background presets',
  }

function KitRow({
  kit,
  active,
  example,
  onClick,
  onColor,
}: {
  kit: BrandKit
  active: boolean
  /** One of the built-in example kits. */
  example?: boolean
  onClick: () => void
  /** The active kit only: change one of its colors. */
  onColor?: (k: PaletteKey, hex: string) => void
}) {
  const icon = kitIcon(kit)
  const colors = kitColors(kit)
  return (
    <div
      data-active={active || undefined}
      className="rounded-lg border border-border transition-colors hover:border-foreground data-active:border-foreground motion-reduce:transition-none"
    >
      <button
        type="button"
        aria-pressed={active}
        onClick={onClick}
        className="flex w-full items-center gap-3 rounded-lg p-2 text-left"
      >
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-md p-1.5"
          style={{ background: icon.background }}
        >
          <LogoPreview
            art={kit.logo.mark}
            color={icon.mark}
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
          {/* The active kit shows its colors below, as pickers. */}
          {!(active && onColor) ? (
            <span className="mt-1 flex gap-1">
              {colors.map((k) => (
                <span
                  key={k}
                  className="size-3 rounded-full border border-white/15"
                  style={{ background: kit.palette[k] }}
                />
              ))}
            </span>
          ) : (
            <span className="mt-0.5 block text-[11px] text-muted-foreground">
              {colors.length} colors · click one to change it
            </span>
          )}
        </span>
        {active ? <Check className="size-4 shrink-0 text-primary" /> : null}
      </button>
      {active && onColor ? (
        <div className="flex flex-wrap gap-x-1.5 gap-y-2 px-2 pb-2.5">
          {colors.map((k) => {
            const r = roleOf(k)
            return (
              <div key={k} className="flex w-9 flex-col items-center gap-1">
                <ColorSwatchPicker
                  value={kit.palette[k]}
                  label={`Change ${r.role.toLowerCase()} color, ${kit.paletteNames[k]}`}
                  title={`${r.role}: ${kit.paletteNames[k]}`}
                  description={r.hint}
                  suggestions={colors
                    .filter((o) => o !== k)
                    .map((o) => ({
                      hex: kit.palette[o],
                      name: kit.paletteNames[o],
                    }))}
                  onChange={(hex) => onColor(k, hex)}
                  className="size-7"
                />
                <span className="w-full truncate text-center text-[9px] leading-none text-muted-foreground">
                  {r.role === 'Background' ? kit.paletteNames[k] : r.role}
                </span>
              </div>
            )
          })}
        </div>
      ) : null}
    </div>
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
  onColor,
  changed,
  saving,
  onSaveColors,
  onUndoColors,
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
  /** Change one of the active kit's colors, live. */
  onColor: (k: PaletteKey, hex: string) => void
  /** The active kit has color changes that aren't saved. */
  changed: boolean
  saving: boolean
  onSaveColors: () => void
  onUndoColors: () => void
}) {
  // An unsaved kit (being tried out) is listed too, so it can be edited.
  // The active kit is shown as it is now (with any color changes).
  const listed = [...examples, ...kits]
  const all = listed.some((k) => k.id === active.id)
    ? listed.map((k) => (k.id === active.id ? active : k))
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
          onColor={k.id === active.id ? onColor : undefined}
        />
      ))}
      {changed ? (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-dashed border-border p-2">
          <span className="min-w-0 flex-1 text-[11px] leading-snug text-muted-foreground">
            {signedIn
              ? 'Color changes aren’t saved yet.'
              : 'Sign in to keep these colors.'}
          </span>
          <Button
            variant="ghost"
            size="xs"
            className="rounded-full"
            onClick={onUndoColors}
          >
            <Undo2 />
            Undo
          </Button>
          <Button
            size="xs"
            className="rounded-full"
            disabled={saving}
            onClick={signedIn ? onSaveColors : onSignIn}
          >
            {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
            {signedIn ? 'Save' : 'Sign in to save'}
          </Button>
        </div>
      ) : null}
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
