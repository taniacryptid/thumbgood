import * as React from 'react'
import {
  ArrowLeft,
  ImagePlus,
  LoaderCircle,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'

import { STARTER_KIT } from '@/brand.config'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  FONT_ROLES,
  fontsFor,
  type FontRole,
  type LibraryFont,
} from '@/lib/brand/fonts'
import {
  PALETTE_ROLES,
  kitColors,
  type BrandKit,
  type BrandText,
  type LogoArt,
  type PaletteKey,
} from '@/lib/brand/kit'
import { logoFromFile } from '@/lib/brand/uploads'
import { ColorSwatchPicker } from './ColorPicker'
import { contrast, luminance } from '@/lib/template/brand'
import { Section, Segmented } from '@/components/generator/controls'

const TEXT_FIELDS: { key: keyof BrandText; label: string }[] = [
  { key: 'eventTitle', label: 'Event label' },
  { key: 'eventHeadline', label: 'Event headline' },
  { key: 'showcaseHeadline', label: 'Showcase headline' },
  { key: 'showcaseDetails', label: 'Showcase line' },
  { key: 'coverTitle', label: 'Show name (covers)' },
  { key: 'coverHeadline', label: 'Episode topic (covers)' },
  { key: 'thumbnailTitle', label: 'Series (thumbnails)' },
  { key: 'thumbnailHeadline', label: 'Thumbnail headline' },
]

const KIND_LABELS: Record<LibraryFont['kind'], string> = {
  display: 'Display',
  sans: 'Sans',
  serif: 'Serif',
  mono: 'Mono',
}

/** A logo piece, drawn in one color the way the artwork draws it. */
export function LogoPreview({
  art,
  color,
  className,
}: {
  art: LogoArt
  color: string
  className?: string
}) {
  if (art.path)
    return (
      <svg
        viewBox={`0 0 ${art.width} ${art.height}`}
        className={className}
        aria-hidden="true"
      >
        <path d={art.path} fill={color} />
      </svg>
    )
  return (
    <span
      aria-hidden="true"
      className={className}
      style={{
        width: '100%',
        height: '100%',
        background: color,
        maskImage: `url(${art.image})`,
        maskSize: 'contain',
        maskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskImage: `url(${art.image})`,
        WebkitMaskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
      }}
    />
  )
}

function ColorRow({
  kit,
  k,
  role,
  hint,
  onChange,
}: {
  kit: BrandKit
  k: PaletteKey
  role?: string
  hint?: string
  onChange: (hex: string, name: string) => void
}) {
  const hex = kit.palette[k]
  return (
    <div className="flex items-center gap-2.5">
      <ColorSwatchPicker
        value={hex}
        label={`${role ?? kit.paletteNames[k]} color`}
        title={role ? `${role}: ${kit.paletteNames[k]}` : kit.paletteNames[k]}
        description={hint}
        suggestions={kitColors(kit)
          .filter((o) => o !== k)
          .map((o) => ({ hex: kit.palette[o], name: kit.paletteNames[o] }))}
        onChange={(v) => onChange(v, kit.paletteNames[k])}
        className="size-8"
      />
      <div className="min-w-0 flex-1">
        <Input
          value={kit.paletteNames[k]}
          maxLength={40}
          aria-label={`${role ?? 'Color'} name`}
          onChange={(e) => onChange(hex, e.target.value)}
          className="h-7 text-[13px]"
        />
        {role ? (
          <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
            <span className="text-foreground">{role}</span> · {hint}
          </div>
        ) : null}
      </div>
      <span className="w-16 shrink-0 text-right font-mono text-[11px] text-muted-foreground">
        {hex}
      </span>
    </div>
  )
}

/** Notes about colors the layouts rely on, so text stays readable. */
function paletteWarnings(kit: BrandKit) {
  const p = kit.palette
  const out: string[] = []
  if (luminance(p.black) > 0.08 || luminance(p.ink) > 0.12)
    out.push('Dark and Deep work best very dark: they sit behind light text.')
  if (luminance(p.white) < 0.7 || luminance(p.mist) < 0.55)
    out.push(
      'Light and Soft light work best very light: they sit behind dark text.',
    )
  if (contrast(p.white, p.black) < 7)
    out.push('Light on Dark is under 7:1, so small text may be hard to read.')
  if (contrast(p.red, p.black) < 3)
    out.push(
      'The accent is under 3:1 on Dark, so the accent headline often falls back to the text color.',
    )
  return out
}

/**
 * The brand kit editor, shown in place of the sidebar's steps. Every change
 * applies to the preview straight away; Save keeps it in the account.
 */
export function BrandKitEditor({
  kit,
  isNew,
  example,
  signedIn,
  saving,
  onChange,
  onSave,
  onCancel,
  onDelete,
  onSignIn,
}: {
  kit: BrandKit
  isNew: boolean
  /** An admin editing an example kit: saving changes it for everyone. */
  example?: boolean
  signedIn: boolean
  saving: boolean
  onChange: (kit: BrandKit) => void
  onSave: () => void
  onCancel: () => void
  onDelete?: () => void
  onSignIn: () => void
}) {
  const logoRef = React.useRef<HTMLInputElement>(null)
  const markRef = React.useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = React.useState(false)
  const set = (patch: Partial<BrandKit>) => onChange({ ...kit, ...patch })

  const setColor = (k: PaletteKey, hex: string, name: string) =>
    set({
      palette: { ...kit.palette, [k]: hex },
      paletteNames: { ...kit.paletteNames, [k]: name },
    })

  const upload = async (file: File, which: 'logo' | 'mark') => {
    setUploading(true)
    try {
      const art = await logoFromFile(file)
      const markIsPlaceholder =
        kit.logo.mark.path === STARTER_KIT.logo.mark.path
      set({
        logo:
          which === 'mark'
            ? { ...kit.logo, mark: art }
            : {
                full: art,
                wordmark: art,
                // Until an icon is added, the logo stands in for it.
                mark: markIsPlaceholder ? art : kit.logo.mark,
              },
      })
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'That logo couldn’t be used.',
      )
    } finally {
      setUploading(false)
    }
  }

  const fileInput = (
    ref: React.RefObject<HTMLInputElement | null>,
    which: 'logo' | 'mark',
  ) => (
    <input
      ref={ref}
      type="file"
      accept="image/svg+xml,image/png,image/jpeg,image/webp,.svg"
      className="hidden"
      aria-hidden="true"
      tabIndex={-1}
      onChange={(e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) void upload(file, which)
      }}
    />
  )

  const warnings = paletteWarnings(kit)
  // Only the colors this kit's layouts and backgrounds use (5 to 9).
  const colors = kitColors(kit).map(
    (key) =>
      PALETTE_ROLES.find((r) => r.key === key) ?? {
        key,
        role: 'Background',
        hint: 'Used in background presets',
      },
  )

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-4 flex items-center gap-2 border-b border-border bg-card px-4 py-3 sm:-mx-5 sm:px-5">
        <Button
          variant="ghost"
          size="icon-sm"
          className="rounded-full"
          aria-label="Back to the design, without saving"
          title="Back without saving"
          onClick={onCancel}
        >
          <ArrowLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <div className="eyebrow text-muted-foreground">
            {example
              ? 'Example kit (everyone)'
              : isNew
                ? 'New brand kit'
                : 'Brand kit'}
          </div>
          <div className="truncate text-sm font-medium">{kit.name}</div>
        </div>
        {signedIn ? (
          <Button
            size="sm"
            className="rounded-full"
            disabled={saving || uploading}
            onClick={onSave}
          >
            {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
            Save
          </Button>
        ) : (
          <Button size="sm" className="rounded-full" onClick={onSignIn}>
            Sign in to save
          </Button>
        )}
      </div>

      {example ? (
        <p className="mt-4 rounded-lg border border-border bg-muted/40 p-3 text-[12px] leading-snug text-muted-foreground">
          You’re editing an example kit as an admin. Saving changes it for
          everyone who uses the app, including people who aren’t signed in.
        </p>
      ) : null}

      {!signedIn ? (
        <p className="mt-4 rounded-lg border border-border bg-muted/40 p-3 text-[12px] leading-snug text-muted-foreground">
          Try your brand here: the preview updates as you go. To keep it for
          next time, sign in (it’s free) and save it.
        </p>
      ) : null}

      <Section title="Name">
        <Input
          aria-label="Brand kit name"
          value={kit.name}
          maxLength={60}
          onChange={(e) => set({ name: e.target.value })}
        />
      </Section>

      <Section title="Logo">
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['Logo', 'full', logoRef],
              ['Icon', 'mark', markRef],
            ] as const
          ).map(([label, piece, ref]) => (
            <button
              key={piece}
              type="button"
              onClick={() => ref.current?.click()}
              disabled={uploading}
              className="group grid gap-2 rounded-lg border border-border p-2 text-left transition-colors hover:border-foreground disabled:opacity-60"
            >
              <span className="flex h-16 items-center justify-center rounded-md bg-[#0b0c12] p-2">
                <LogoPreview
                  art={kit.logo[piece]}
                  color="#ffffff"
                  className="block size-full"
                />
              </span>
              <span className="flex items-center justify-between text-[12px]">
                {label}
                <ImagePlus className="size-3.5 text-muted-foreground group-hover:text-foreground" />
              </span>
            </button>
          ))}
        </div>
        {fileInput(logoRef, 'logo')}
        {fileInput(markRef, 'mark')}
        <p className="text-[11px] leading-snug text-muted-foreground">
          SVG or PNG, ideally one color on a transparent background. Logos are
          drawn in one color (white, black or your accent), and a solid
          background is removed automatically. The icon is used for the Mark and
          Tile styles.
        </p>
        {kit.logo.full.path !== STARTER_KIT.logo.full.path ||
        kit.logo.mark.path !== STARTER_KIT.logo.mark.path ? (
          <Button
            variant="ghost"
            size="xs"
            className="rounded-full"
            onClick={() => set({ logo: STARTER_KIT.logo })}
          >
            Use the placeholder logo
          </Button>
        ) : null}
      </Section>

      <Section title="Colors">
        <div className="space-y-1.5">
          <Label className="text-[12px]">Backgrounds</Label>
          <Segmented
            label="Backgrounds"
            value={kit.ground}
            options={[
              {
                value: 'dark',
                label: 'Dark',
                title: 'Presets use Dark and Deep, with light text',
              },
              {
                value: 'light',
                label: 'Light',
                title: 'Presets use Light and Soft light, with dark text',
              },
              {
                value: 'neon',
                label: '8-bit',
                title:
                  'Pixelated, dithered backgrounds lit by the bright accents: bands, glows and a sunset',
              },
            ]}
            onChange={(ground) => set({ ground })}
          />
        </div>
        <div className="space-y-3">
          {colors.map((r) => (
            <ColorRow
              key={r.key}
              kit={kit}
              k={r.key}
              role={r.role}
              hint={r.hint}
              onChange={(hex, name) => setColor(r.key, hex, name)}
            />
          ))}
        </div>
        {warnings.length ? (
          <ul className="space-y-1 rounded-lg border border-border p-2.5 text-[11px] leading-snug text-muted-foreground">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        ) : null}
      </Section>

      <Section title="Fonts">
        {(Object.keys(FONT_ROLES) as FontRole[]).map((role) => {
          const options = fontsFor(role)
          const kinds = [...new Set(options.map((f) => f.kind))]
          return (
            <div
              key={role}
              className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-3"
            >
              <Label
                htmlFor={`font-${role}`}
                className="text-[13px] text-muted-foreground"
              >
                {FONT_ROLES[role].label}
              </Label>
              <select
                id={`font-${role}`}
                value={kit.fonts[role]}
                onChange={(e) =>
                  set({ fonts: { ...kit.fonts, [role]: e.target.value } })
                }
                className="h-8 rounded-md border border-input bg-transparent px-2 text-[13px]"
              >
                {kinds.map((kind) => (
                  <optgroup key={kind} label={KIND_LABELS[kind]}>
                    {options
                      .filter((f) => f.kind === kind)
                      .map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.family}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </div>
          )
        })}
        <p className="text-[11px] leading-snug text-muted-foreground">
          Open-licence fonts. Fonts beyond the four built in load from a font
          CDN the first time they’re used.
        </p>
      </Section>

      <Section title="Starting text">
        <p className="-mt-2 text-[11px] leading-snug text-muted-foreground">
          What new designs start with, for each kind of graphic.
        </p>
        {TEXT_FIELDS.map((f) => (
          <div key={f.key} className="space-y-1">
            <Label
              htmlFor={`text-${f.key}`}
              className="text-xs text-muted-foreground"
            >
              {f.label}
            </Label>
            <Input
              id={`text-${f.key}`}
              value={kit.text[f.key]}
              maxLength={120}
              onChange={(e) =>
                set({ text: { ...kit.text, [f.key]: e.target.value } })
              }
            />
          </div>
        ))}
      </Section>

      <Section title={`People (${kit.people.length})`}>
        {kit.people.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-3 text-[12px] leading-snug text-muted-foreground">
            Add regular hosts from a speaker card: upload their photo, then
            choose Save to brand. They’ll be one click away in every design.
          </p>
        ) : (
          <ul className="space-y-2">
            {kit.people.map((p) => (
              <li
                key={p.id}
                className="flex items-center gap-2.5 rounded-lg border border-border p-2"
              >
                <img
                  src={p.photo}
                  alt=""
                  className="size-10 shrink-0 rounded-full bg-muted object-cover object-top"
                />
                <div className="grid min-w-0 flex-1 gap-1">
                  <Input
                    value={p.name}
                    aria-label="Name"
                    maxLength={60}
                    className="h-7 text-[13px]"
                    onChange={(e) =>
                      set({
                        people: kit.people.map((q) =>
                          q.id === p.id ? { ...q, name: e.target.value } : q,
                        ),
                      })
                    }
                  />
                  <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={kit.hostId === p.id}
                      onChange={(e) =>
                        set({ hostId: e.target.checked ? p.id : null })
                      }
                    />
                    New designs start with them
                  </label>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="rounded-full"
                  aria-label={`Remove ${p.name || 'this person'}`}
                  onClick={() =>
                    set({
                      people: kit.people.filter((q) => q.id !== p.id),
                      hostId: kit.hostId === p.id ? null : kit.hostId,
                    })
                  }
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {onDelete ? (
        <div className="py-5">
          <Button
            variant="ghost"
            size="sm"
            className="rounded-full text-destructive hover:text-destructive"
            onClick={onDelete}
          >
            <Trash2 />
            {example
              ? 'Reset to the built-in example'
              : 'Delete this brand kit'}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
