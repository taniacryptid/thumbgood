import * as React from 'react'
import {
  ArrowLeft,
  ArrowRight,
  FlipHorizontal2,
  ImagePlus,
  LoaderCircle,
  Magnet,
  RotateCcw,
  ScanFace,
  SlidersHorizontal,
  Scissors,
  Trash2,
  UserPlus,
  Wand2,
  X,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FORMATS, type FormatKey } from '@/lib/template/formats'
import type { Framing } from '@/lib/template/framing'
import { applyTone } from '@/lib/template/photo'
import {
  defaultTone,
  isDefaultTone,
  isFramed,
  type HeadshotStyle,
  type PhotoAsset,
  type PhotoMode,
  type PhotoTone,
  type Speaker,
} from '@/lib/template/state'
import { teamMembers, type TeamMember } from '@/lib/template/team'
import { cn } from '@/lib/utils'

import { RangeRow, Segmented, ToggleRow } from './controls'
import { FaceMarker } from './FaceMarker'
import { PhotoTouchUp, type ArtworkSwatch } from './PhotoTouchUp'

export interface RemovalStatus {
  label: string
  progress?: number
}

interface SpeakerEditorProps {
  speaker: Speaker
  index: number
  total: number
  photo: PhotoAsset | undefined
  removal: RemovalStatus | undefined
  format: FormatKey
  blackAndWhite: boolean
  /** Whether photos snap to fit, which makes reset a snap back. */
  snap: boolean
  /** How the photos are arranged, for the size wording and mystery guests. */
  headshots: HeadshotStyle
  artwork: ArtworkSwatch
  onChange: (patch: Partial<Speaker>) => void
  onRemove: () => void
  onMove: (dir: -1 | 1) => void
  onUpload: (file: File) => void
  onRemoveBackground: () => void
  onSetMode: (mode: PhotoMode) => void
  onClearPhoto: () => void
  onPickTeam: (member: TeamMember) => void
  onTouchUp: (cutout: HTMLCanvasElement) => void
  /** Sets where the face is in the photo, for every size. */
  onMarkFace: (framing: Framing) => void
  /** Saves this photo, name and role to the brand kit's people. */
  onSaveToBrand: () => void
}

function PhotoThumb({
  photo,
  blackAndWhite,
  tone,
}: {
  photo: PhotoAsset
  blackAndWhite: boolean
  tone: PhotoTone
}) {
  const ref = React.useRef<HTMLCanvasElement>(null)
  React.useEffect(() => {
    const c = ref.current
    if (!c) return
    const src = applyTone(
      blackAndWhite ? photo.display.mono : photo.display.color,
      tone,
    )
    const box = 160
    const k = Math.min(box / src.width, box / src.height)
    c.width = Math.round(src.width * k * 2)
    c.height = Math.round(src.height * k * 2)
    const ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(src, 0, 0, c.width, c.height)
  }, [photo, blackAndWhite, tone])
  return <canvas ref={ref} className="max-h-full max-w-full object-contain" />
}

export function SpeakerEditor({
  speaker,
  index,
  total,
  photo,
  removal,
  format,
  blackAndWhite,
  snap,
  headshots,
  artwork,
  onChange,
  onRemove,
  onMove,
  onUpload,
  onRemoveBackground,
  onSetMode,
  onClearPhoto,
  onPickTeam,
  onTouchUp,
  onMarkFace,
  onSaveToBrand,
}: SpeakerEditorProps) {
  const team = teamMembers()
  const [markingFace, setMarkingFace] = React.useState(false)
  // Frames are placed automatically; Spotlight guests are in circles too.
  const framed = isFramed(headshots) || (headshots === 'spotlight' && index > 0)
  const snapped = snap || framed || headshots === 'spotlight'
  const fileRef = React.useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = React.useState(false)
  const [touchingUp, setTouchingUp] = React.useState(false)
  const loadingTeam =
    Boolean(speaker.teamId) && photo?.teamId !== speaker.teamId
  const id = speaker.id
  const adj = speaker.adjust[format]
  const tag = speaker.tag[format]
  const tagMoved = tag.x !== 0 || tag.y !== 0
  const busy = photo?.status === 'removing'
  const tone = speaker.tone
  const toned = !isDefaultTone(tone)
  const setTone = (patch: Partial<PhotoTone>) =>
    onChange({ tone: { ...tone, ...patch } })
  const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`)

  const pickFile = () => fileRef.current?.click()
  const onFiles = (files: FileList | null) => {
    const file = files?.[0]
    if (file) onUpload(file)
  }

  const setAdjust = (patch: Partial<typeof adj>) =>
    onChange({
      adjust: {
        ...speaker.adjust,
        [format]: { ...adj, ...patch },
      },
    })

  return (
    <div className="rounded-xl border border-border bg-background/40 p-3">
      <div className="mb-3 flex items-center justify-between">
        <span className="eyebrow text-muted-foreground">
          Speaker {index + 1}
        </span>
        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Move speaker ${index + 1} left`}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            <ArrowLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Move speaker ${index + 1} right`}
            disabled={index === total - 1}
            onClick={() => onMove(1)}
          >
            <ArrowRight />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Remove speaker ${index + 1}`}
            onClick={onRemove}
          >
            <X />
          </Button>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          onFiles(e.target.files)
          e.target.value = ''
        }}
      />

      <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-3">
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            onFiles(e.dataTransfer.files)
          }}
          className={cn(
            'relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-lg border',
            photo ? 'checker border-border' : 'border-dashed border-border',
            dragOver && 'border-primary',
          )}
        >
          {photo ? (
            <>
              <PhotoThumb
                photo={photo}
                blackAndWhite={blackAndWhite}
                tone={tone}
              />
              {busy ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-background/75 p-2 text-center">
                  <LoaderCircle className="size-4 animate-spin text-primary motion-reduce:animate-none" />
                  <span className="text-[11px] leading-tight">
                    {removal?.label ?? 'Working…'}
                  </span>
                  {removal?.progress !== undefined ? (
                    <span className="h-0.5 w-14 overflow-hidden rounded bg-border">
                      <span
                        className="block h-full bg-primary"
                        style={{
                          width: `${Math.round(removal.progress * 100)}%`,
                        }}
                      />
                    </span>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : loadingTeam ? (
            <LoaderCircle
              aria-label="Loading team photo"
              className="size-4 animate-spin text-muted-foreground motion-reduce:animate-none"
            />
          ) : (
            <button
              type="button"
              onClick={pickFile}
              className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground motion-reduce:transition-none"
            >
              <ImagePlus className="size-5" />
              <span className="text-[11px] leading-tight">
                Upload or
                <br />
                drop photo
              </span>
            </button>
          )}
        </div>

        <div className="min-w-0 space-y-2.5">
          <div>
            <Label
              htmlFor={`${id}-name`}
              className="mb-1.5 text-xs text-muted-foreground"
            >
              Name
            </Label>
            <Input
              id={`${id}-name`}
              value={speaker.name}
              maxLength={40}
              placeholder="Name on the tag"
              onChange={(e) => onChange({ name: e.target.value })}
            />
          </div>
          <div>
            <Label
              htmlFor={`${id}-role`}
              className="mb-1.5 text-xs text-muted-foreground"
            >
              Role <span className="font-normal">(optional)</span>
            </Label>
            <Input
              id={`${id}-role`}
              value={speaker.role}
              maxLength={48}
              placeholder="e.g. Developer Advocate"
              onChange={(e) => onChange({ role: e.target.value })}
            />
          </div>
        </div>
      </div>

      {team.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-0.5 text-[11px] text-muted-foreground">
            Your people
          </span>
          {team.map((m) => {
            const active = speaker.teamId === m.id
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                title={`Use ${m.name}’s photo`}
                onClick={() => onPickTeam(m)}
                className="flex h-7 items-center gap-1.5 rounded-full border border-border pr-2.5 pl-0.5 text-[12px] transition-colors hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background motion-reduce:transition-none"
              >
                <img
                  src={m.photo}
                  alt=""
                  loading="lazy"
                  className="size-6 rounded-full bg-muted object-cover object-top"
                />
                {m.name}
              </button>
            )
          })}
        </div>
      ) : null}

      {photo ? (
        <div className="mt-3 space-y-3">
          {photo.status === 'error' && photo.error ? (
            <p role="alert" className="text-xs leading-snug text-destructive">
              {photo.error}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-1.5">
            {photo.cutout ? (
              <Segmented
                label="Photo background"
                value={photo.mode}
                onChange={onSetMode}
                options={[
                  { value: 'cutout', label: 'Cut-out' },
                  { value: 'original', label: 'Original' },
                ]}
              />
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                disabled={busy}
                onClick={onRemoveBackground}
              >
                <Scissors />
                Remove background
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              disabled={busy}
              title="Erase leftover background or restore parts of the photo by hand"
              onClick={() => setTouchingUp(true)}
            >
              <Wand2 />
              Touch up
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              disabled={busy}
              title={
                photo.framingMeasured
                  ? 'The face is marked. Adjust the eye, chin and center lines'
                  : 'Show where the eyes and chin are, so every size frames this photo well'
              }
              onClick={() => setMarkingFace(true)}
            >
              <ScanFace />
              Mark face
            </Button>
            {!photo.teamId ? (
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                disabled={busy}
                title="Keep this photo, name and role in your brand kit, to pick in any design"
                onClick={onSaveToBrand}
              >
                <UserPlus />
                Save to brand
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              className="rounded-full"
              onClick={pickFile}
              disabled={busy}
            >
              Replace
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="rounded-full"
              aria-label={`Remove photo for speaker ${index + 1}`}
              onClick={onClearPhoto}
            >
              <Trash2 />
            </Button>
          </div>
          <details
            className="rounded-md border border-border"
            open={toned || undefined}
          >
            <summary className="flex cursor-pointer list-none items-center gap-1.5 px-2.5 py-1.5 text-[12px] text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
              <SlidersHorizontal className="size-3.5" />
              Adjust photo
              {toned ? (
                <span className="ml-auto text-[11px] text-primary">
                  Adjusted
                </span>
              ) : null}
            </summary>
            <div className="space-y-1 px-2.5 pt-1 pb-2">
              <RangeRow
                id={`${id}-brightness`}
                label="Brightness"
                value={tone.brightness}
                min={-100}
                max={100}
                step={1}
                format={signed}
                onChange={(brightness) => setTone({ brightness })}
              />
              <RangeRow
                id={`${id}-contrast`}
                label="Contrast"
                value={tone.contrast}
                min={-100}
                max={100}
                step={1}
                format={signed}
                onChange={(contrast) => setTone({ contrast })}
              />
              {!blackAndWhite ? (
                <RangeRow
                  id={`${id}-saturation`}
                  label="Saturation"
                  value={tone.saturation}
                  min={-100}
                  max={100}
                  step={1}
                  format={signed}
                  onChange={(saturation) => setTone({ saturation })}
                />
              ) : null}
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-muted-foreground">
                  Applies to every size
                </span>
                <Button
                  variant="ghost"
                  size="xs"
                  className="rounded-full"
                  disabled={!toned}
                  aria-label={`Reset photo adjustments for speaker ${index + 1}`}
                  onClick={() => onChange({ tone: defaultTone() })}
                >
                  <RotateCcw />
                  Reset
                </Button>
              </div>
            </div>
          </details>
        </div>
      ) : null}

      {markingFace && photo ? (
        <FaceMarker
          asset={photo}
          speakerLabel={speaker.name.trim() || `Speaker ${index + 1}`}
          onClose={() => setMarkingFace(false)}
          onApply={(framing) => {
            onMarkFace(framing)
            setMarkingFace(false)
          }}
        />
      ) : null}

      {!photo && framed ? (
        <div className="mt-3">
          <ToggleRow
            id={`${id}-mystery`}
            label="Mystery guest"
            hint="Exports a question mark in the frame until there’s a photo."
            checked={speaker.mystery}
            onChange={(mystery) => onChange({ mystery })}
          />
        </div>
      ) : null}

      {touchingUp && photo ? (
        <PhotoTouchUp
          asset={photo}
          artwork={artwork}
          speakerLabel={speaker.name.trim() || `Speaker ${index + 1}`}
          onClose={() => setTouchingUp(false)}
          onApply={(cutout) => {
            onTouchUp(cutout)
            setTouchingUp(false)
          }}
        />
      ) : null}

      <div className="mt-3 space-y-1">
        <RangeRow
          id={`${id}-scale`}
          label={framed ? 'Frame size' : 'Photo size'}
          value={adj.scale}
          min={0.35}
          max={2.5}
          step={0.01}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => setAdjust({ scale: v })}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-muted-foreground">
            {snapped
              ? `Placed automatically · changes apply to ${FORMATS[format].label}`
              : `Position and size apply to ${FORMATS[format].label}`}
          </span>
          <div className="flex gap-1">
            {tagMoved ? (
              <Button
                variant="ghost"
                size="xs"
                className="rounded-full"
                title="Put the name tag back under the speaker"
                aria-label={`Reset name tag position for speaker ${index + 1}`}
                onClick={() =>
                  onChange({
                    tag: {
                      ...speaker.tag,
                      [format]: { x: 0, y: 0 },
                    },
                  })
                }
              >
                <RotateCcw />
                Tag
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Mirror photo for speaker ${index + 1}`}
              aria-pressed={speaker.flip}
              title="Mirror photo"
              className="aria-pressed:bg-accent aria-pressed:text-primary"
              onClick={() => onChange({ flip: !speaker.flip })}
            >
              <FlipHorizontal2 />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={
                snapped
                  ? `Snap speaker ${index + 1} back to fit`
                  : `Reset position and size for speaker ${index + 1}`
              }
              title={
                snapped
                  ? 'Snap back to fit, undoing moves and resizing'
                  : 'Reset position and size'
              }
              disabled={adj.x === 0 && adj.y === 0 && adj.scale === 1}
              onClick={() => setAdjust({ x: 0, y: 0, scale: 1 })}
            >
              {snapped ? <Magnet /> : <RotateCcw />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
