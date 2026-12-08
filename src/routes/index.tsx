import { APP } from '@/app.config'
import { STARTER_KIT, fromStarter } from '@/brand.config'
import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  Bookmark,
  Braces,
  Code,
  Copy,
  Download,
  FileUp,
  Magnet,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Video,
} from 'lucide-react'
import { toast } from 'sonner'

import {
  BrandMark,
  RangeRow,
  Section,
  Segmented,
  ToggleRow,
} from '@/components/generator/controls'
import { ContrastReport } from '@/components/generator/ContrastReport'
import {
  GradientEditor,
  TextureEditor,
} from '@/components/generator/GradientEditor'
import { GradientPicker } from '@/components/generator/GradientPicker'
import {
  HEADSHOT_DIAGRAMS,
  KIND_DIAGRAMS,
  OptionCards,
  THUMB_LOOK_DIAGRAMS,
  WIDE_DIAGRAMS,
} from '@/components/generator/OptionCards'
import type { ArtworkSwatch } from '@/components/generator/PhotoTouchUp'
import { SizesRail } from '@/components/generator/SizesRail'
import {
  SpeakerEditor,
  type RemovalStatus,
} from '@/components/generator/SpeakerEditor'
import { StageCanvas } from '@/components/generator/StageCanvas'
import { AccountMenu } from '@/components/account/AccountMenu'
import { ThemeToggle } from '@/components/ThemeToggle'
import { AuthDialog } from '@/components/account/AuthDialog'
import { BrandKitEditor } from '@/components/account/BrandKitEditor'
import { BrandKitPicker } from '@/components/account/BrandKitPicker'
import { SaveTemplate } from '@/components/account/SaveTemplate'
import { TemplateLibrary } from '@/components/account/TemplateLibrary'
import { StepFooter, StepNav, type Step } from '@/components/generator/Steps'
import { Button } from '@/components/ui/button'
import {
  createTemplate,
  deleteTemplate,
  listTemplates,
  updateTemplate,
  type SavedTemplate,
} from '@/lib/account/api'
import { isAdmin, useAuth } from '@/lib/account/auth'
import { DRAFT_ID, isSaved, useBrandKits } from '@/lib/account/useBrandKits'
import { recolorDesign } from '@/lib/brand/apply'
import {
  isExample,
  kitColors,
  type BrandKit,
  type PaletteKey,
} from '@/lib/brand/kit'
import { personFromPhoto } from '@/lib/brand/uploads'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { removeBackground } from '@/lib/template/background-removal'
import {
  embedHtml,
  presetJson,
  readPresetJson,
  recordLoop,
  saveBlob,
  videoType,
} from '@/lib/template/export'
import {
  SIZE_LIMITS,
  SIZE_LIMIT_BYTES,
  canvasEncoder,
  fitToLimit,
  formatBytes,
  loadSizeLimit,
  saveSizeLimit,
  type FittedImage,
  type SizeLimit,
} from '@/lib/template/file-size'
import {
  matchPreset,
  modeLabel,
  presetSpec,
  shuffleGradient,
  type GradientSpec,
} from '@/lib/template/gradient'
import {
  analyze2026,
  logoBesideLabel,
  ringColorOf,
  type ContrastReport as Report,
} from '@/lib/template/render-2026'
import {
  PALETTE,
  PALETTE_NAMES,
  contrast,
  getBrand,
} from '@/lib/template/brand'
import type { Framing } from '@/lib/template/framing'
import {
  allAtDefault,
  clearPositions,
  copyNudges,
  hasNudges,
  savePositions,
  savedPositions,
  similarSizes,
  withSavedPositions,
} from '@/lib/template/positions'
import { LOGO_COLORS, LOGO_STYLES, type LogoColor } from '@/lib/template/logo'
import {
  FORMATS,
  KIND_FORMATS,
  hasTextOnTop,
  isCover,
  isThumbnail,
  ratiosFor,
  type FormatKey,
} from '@/lib/template/formats'
import {
  createPhotoAsset,
  fileToCanvas,
  withCutout,
  withMode,
} from '@/lib/template/photo'
import { analyzeThumbnail } from '@/lib/template/render-thumbnail'
import {
  CANVAS_FONTS,
  renderTemplate,
  renderToCanvas,
} from '@/lib/template/render'
import {
  DESIGN_KINDS,
  HEADSHOT_STYLES,
  applyKind,
  LOGO_POSITIONS,
  MAX_SPEAKERS,
  TEXT_POSITIONS,
  THUMB_LOOKS,
  THUMB_SPEAKERS,
  WIDE_LAYOUTS,
  clearSavedDesign,
  createDefaultDesign,
  createSpeaker,
  defaultAdjust,
  loadDesign,
  parseDesign,
  plainText,
  saveDesign,
  type DesignKind,
  type DesignState,
  type HeadshotStyle,
  type PhotoAdjust,
  type PhotoAsset,
  type TagOffset,
  type PhotoMode,
  type LogoPosition,
  type Speaker,
  type TextPosition,
  type RingColor,
  type TextTone,
  type ThumbLook,
  type ThumbSpeaker,
  type WideLayout,
} from '@/lib/template/state'
import {
  findTeamMember,
  findTeamMemberByName,
  loadTeamPhoto,
  type TeamMember,
} from '@/lib/template/team'

export const Route = createFileRoute('/')({
  component: Generator,
})

const percent = (v: number) => `${Math.round(v * 100)}%`

/** The kit's colors bright enough for a ring around a dark circle. */
const ringColors = () =>
  kitColors(getBrand()).filter((c) => contrast(PALETTE[c], PALETTE.black) >= 3)

function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48)
      .replace(/-+$/g, '') || 'livestream'
  )
}

const baseName = (design: DesignState) =>
  slugify(`${design.title} ${design.subtitle}`)

/** The exported size: smaller than the format only when a limit forced it. */
const outputSize = (key: FormatKey, scale: number) => {
  const f = FORMATS[key]
  return scale >= 1
    ? { w: f.w, h: f.h }
    : {
        w: Math.max(1, Math.round(f.w * scale)),
        h: Math.max(1, Math.round(f.h * scale)),
      }
}

function fileName(design: DesignState, key: FormatKey, image: FittedImage) {
  const { w, h } = outputSize(key, image.scale)
  return `${baseName(design)}-${key}-${w}x${h}.${image.ext}`
}

/** Encodes the artwork within the size limit and saves it. */
async function downloadCanvas(
  canvas: HTMLCanvasElement,
  design: DesignState,
  key: FormatKey,
  limit: SizeLimit,
) {
  const image = await fitToLimit(canvasEncoder(canvas), SIZE_LIMIT_BYTES[limit])
  saveBlob(fileName(design, key, image), image.blob)
  return image
}

/** "PNG, 1.4 MB" or "JPEG 88%, 1.9 MB, reduced to 1260×659". */
function describeImage(key: FormatKey, image: FittedImage) {
  const kind =
    image.type === 'image/png'
      ? 'PNG'
      : `JPEG ${Math.round(image.quality * 100)}%`
  const { w, h } = outputSize(key, image.scale)
  const resized = image.scale < 1 ? `, reduced to ${w}×${h}` : ''
  return `${kind}, ${formatBytes(image.blob.size)}${resized}`
}

const limitLabel = (limit: SizeLimit) =>
  SIZE_LIMITS.find((l) => l.value === limit)?.label ?? ''

const isTyping = (el: Element | null) =>
  !!el &&
  (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName) ||
    (el as HTMLElement).isContentEditable)

/** Auto, then every palette color bright enough on the dark slot. */
function AccentPicker({
  label,
  value,
  auto,
  onChange,
}: {
  label: string
  value: RingColor
  /** The color Auto picks for this gradient. */
  auto: string
  onChange: (v: RingColor) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      <button
        type="button"
        aria-pressed={value === 'auto'}
        title="The most colorful color in the gradient"
        onClick={() => onChange('auto')}
        className="flex h-7 items-center gap-1.5 rounded-full border border-border pr-2.5 pl-1 text-[12px] transition-colors hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background motion-reduce:transition-none"
      >
        <span
          aria-hidden="true"
          className="size-5 rounded-full border border-black/20"
          style={{ background: auto }}
        />
        Auto
      </button>
      {ringColors().map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={value === c}
          aria-label={PALETTE_NAMES[c]}
          title={PALETTE_NAMES[c]}
          onClick={() => onChange(c)}
          className="size-7 rounded-full border-2 border-transparent p-0.5 transition-colors hover:border-muted-foreground aria-pressed:border-foreground motion-reduce:transition-none"
        >
          <span
            aria-hidden="true"
            className="block size-full rounded-full"
            style={{ background: PALETTE[c] }}
          />
        </button>
      ))}
    </div>
  )
}

function Generator() {
  const [design, setDesign] = React.useState<DesignState>(createDefaultDesign)
  const [hydrated, setHydrated] = React.useState(false)
  const [photos, setPhotos] = React.useState<Record<string, PhotoAsset>>({})
  const [removal, setRemoval] = React.useState<Record<string, RemovalStatus>>(
    {},
  )
  const [pickedFormat, setFormat] = React.useState<FormatKey>('square')
  const [fontsReady, setFontsReady] = React.useState(false)
  const [autoRemove, setAutoRemove] = React.useState(true)
  const [sizeLimit, setSizeLimitState] = React.useState<SizeLimit>('none')
  const setSizeLimit = (limit: SizeLimit) => {
    setSizeLimitState(limit)
    saveSizeLimit(limit)
  }
  // Each kind offers its own sizes; the selected size is always one of them.
  const format = KIND_FORMATS[design.kind].includes(pickedFormat)
    ? pickedFormat
    : KIND_FORMATS[design.kind][0]
  const [exporting, setExporting] = React.useState<FormatKey | 'all' | null>(
    null,
  )
  // 2026: the gradient's animation. `time` is the frame shown while paused
  // (and in the thumbnails); `timeRef` follows the preview while it plays.
  const [playing, setPlaying] = React.useState(false)
  const [time, setTime] = React.useState(0)
  const timeRef = React.useRef(0)
  const [report, setReport] = React.useState<Report | null>(null)
  const [recording, setRecording] = React.useState<number | null>(null)
  const importRef = React.useRef<HTMLInputElement>(null)
  const [step, setStep] = React.useState<Step>('start')
  const goTo = (s: Step) => {
    setEditing(null)
    setStep(s)
    document
      .querySelector('[aria-label="Graphic settings"]')
      ?.scrollTo({ top: 0 })
  }

  /* ---------- Account, brand kits and templates ---------- */

  const auth = useAuth()
  const [authOpen, setAuthOpen] = React.useState(false)
  const [authReason, setAuthReason] = React.useState<string | undefined>()
  const askSignIn = (reason?: string) => {
    setAuthReason(reason)
    setAuthOpen(true)
  }
  const brands = useBrandKits(!!auth.user, auth.ready, (from, to) => {
    // Every renderer reads the new brand; a new design object redraws them.
    setDesign((d) => (from === to ? { ...d } : recolorDesign(d, from, to)))
  })

  // The brand kit editor: a draft that's live in the preview until saved.
  // `example`: an admin editing one of the example kits for everyone.
  const [editing, setEditing] = React.useState<{
    draft: BrandKit
    before: BrandKit
    isNew: boolean
    example?: boolean
  } | null>(null)
  const admin = isAdmin(auth.user)
  const editExample = () => {
    const before = brands.active
    if (!admin || !isExample(before)) return
    setEditing({ before, isNew: false, example: true, draft: before })
  }
  // Quick color changes from the kit list: live like the editor, kept
  // until saved or undone. An example becomes the user's own copy.
  const [recolor, setRecolor] = React.useState<{
    before: BrandKit
    draft: BrandKit
  } | null>(null)
  const quickColor = (k: PaletteKey, hex: string) => {
    const before = recolor?.before ?? brands.active
    const cur =
      recolor?.draft ??
      (isSaved(brands.active) || brands.active.id === DRAFT_ID
        ? brands.active
        : {
            ...fromStarter(brands.active),
            id: DRAFT_ID,
            name: `My ${brands.active.name}`,
          })
    const draft = { ...cur, palette: { ...cur.palette, [k]: hex } }
    setRecolor({ before, draft })
    void brands.use(draft)
  }
  const undoColors = () => {
    if (recolor) void brands.use(recolor.before)
    setRecolor(null)
  }
  const saveColors = async () => {
    if (!recolor) return
    try {
      const saved = await brands.save(recolor.draft)
      setRecolor(null)
      toast.success(`Saved ${saved.name}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Saving failed.')
    }
  }
  const startEditing = (isNew: boolean, draft?: BrandKit) => {
    // Unsaved quick color changes carry into the editor, and Back undoes them.
    const before = recolor?.before ?? brands.active
    setRecolor(null)
    const base = fromStarter(draft ?? brands.active)
    setEditing({
      before,
      isNew: isNew || !isSaved(base),
      draft:
        isNew || !isSaved(base)
          ? {
              ...base,
              id: DRAFT_ID,
              name:
                isSaved(base) || base.id === DRAFT_ID ? base.name : 'My brand',
            }
          : base,
    })
    if (draft) void brands.use(draft)
  }
  const editDraft = (draft: BrandKit) => {
    setEditing((e) => (e ? { ...e, draft } : e))
    void brands.use(draft)
  }
  const cancelEditing = () => {
    if (editing) void brands.use(editing.before)
    setEditing(null)
  }
  const saveDraft = async () => {
    if (!editing) return
    try {
      const saved = editing.example
        ? await brands.publishExample(editing.draft)
        : await brands.save(editing.draft)
      setEditing(null)
      toast.success(
        editing.example
          ? `Saved the ${saved.name} example for everyone`
          : `Saved ${saved.name}`,
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Saving failed.')
    }
  }
  const resetExampleKit = async (kit: BrandKit) => {
    if (
      !window.confirm(
        `Put the ${kit.name} example back to the built-in version for everyone?`,
      )
    )
      return
    try {
      await brands.resetExample(kit.id)
      setEditing(null)
      toast.success(`Reset the ${kit.name} example`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Resetting failed.')
    }
  }
  const deleteBrand = async (kit: BrandKit) => {
    if (!window.confirm(`Delete the ${kit.name} brand kit and its uploads?`))
      return
    try {
      await brands.remove(kit.id)
      setEditing(null)
      toast.success(`Deleted ${kit.name}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Deleting failed.')
    }
  }

  // Templates belong to the signed-in user; `owner` says whose list it is.
  const userId = auth.user?.id ?? null
  const [library, setLibrary] = React.useState<{
    owner: string | null
    list: SavedTemplate[]
  }>({ owner: null, list: [] })
  const templates = userId && library.owner === userId ? library.list : []
  const templatesLoading = !!userId && library.owner !== userId
  const setTemplates = (fn: (list: SavedTemplate[]) => SavedTemplate[]) =>
    setLibrary((l) => ({ ...l, list: fn(l.list) }))
  const [openTemplateState, setOpenTemplate] = React.useState<{
    id: string
    name: string
  } | null>(null)
  const openTemplate = userId ? openTemplateState : null
  const [savingTemplate, setSavingTemplate] = React.useState(false)
  React.useEffect(() => {
    if (!userId) return
    let cancelled = false
    listTemplates()
      .then((list) => {
        if (!cancelled) setLibrary({ owner: userId, list })
      })
      .catch((err: unknown) => {
        if (!cancelled) setLibrary({ owner: userId, list: [] })
        toast.error(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  // Latest design, for async work that must check it is still wanted.
  const designRef = React.useRef(design)
  React.useEffect(() => {
    designRef.current = design
  }, [design])
  // Team photos being fetched, by speaker id, so each loads only once.
  const teamLoads = React.useRef(new Map<string, string>())

  // Restore saved text and settings after the first client render.
  React.useEffect(() => {
    const saved = loadDesign()
    if (saved) setDesign(saved)
    setSizeLimitState(loadSizeLimit())
    setHydrated(true)
  }, [])

  React.useEffect(() => {
    if (!hydrated) return
    const t = window.setTimeout(() => saveDesign(design), 300)
    return () => window.clearTimeout(t)
  }, [design, hydrated])

  React.useEffect(() => {
    let cancelled = false
    Promise.all(CANVAS_FONTS.map((f) => document.fonts.load(f)))
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) setFontsReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Show the library photo for every speaker linked to a team member.
  React.useEffect(() => {
    if (!hydrated) return
    for (const sp of design.speakers) {
      const member = findTeamMember(sp.teamId)
      if (!member || photos[sp.id]?.teamId === member.id) continue
      if (teamLoads.current.get(sp.id) === member.id) continue
      teamLoads.current.set(sp.id, member.id)
      loadTeamPhoto(member)
        .then((asset) => {
          teamLoads.current.delete(sp.id)
          const still = designRef.current.speakers.some(
            (s) => s.id === sp.id && s.teamId === member.id,
          )
          if (still) setPhotos((p) => ({ ...p, [sp.id]: asset }))
        })
        .catch((err: unknown) => {
          // Keep the entry so a broken photo isn't retried on every edit.
          toast.error(
            err instanceof Error
              ? err.message
              : 'A photo from the brand kit failed to load.',
          )
        })
    }
  }, [design.speakers, photos, hydrated])

  const update = (patch: Partial<DesignState>) =>
    setDesign((d) => ({ ...d, ...patch }))

  const setGradient = React.useCallback(
    (gradientSpec: GradientSpec) => setDesign((d) => ({ ...d, gradientSpec })),
    [],
  )
  // Presets and Shuffle keep the loop length, as in the generator.
  const applyPreset = (i: number) =>
    setDesign((d) => ({
      ...d,
      gradientSpec: { ...presetSpec(i), loop: d.gradientSpec.loop },
    }))
  const shuffle = () =>
    setDesign((d) => ({
      ...d,
      gradientSpec: shuffleGradient(d.gradientSpec.loop),
    }))

  const togglePlay = React.useCallback(() => {
    setPlaying((p) => {
      // Pausing keeps the current frame for the thumbnails and downloads.
      if (p) setTime(timeRef.current)
      return !p
    })
  }, [])

  // Space plays and pauses, as in the generator.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || isTyping(document.activeElement))
        return
      e.preventDefault()
      togglePlay()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [togglePlay])

  // The contrast check for the selected size.
  React.useEffect(() => {
    const t = window.setTimeout(
      () =>
        setReport(
          isThumbnail(format)
            ? analyzeThumbnail(FORMATS[format], design, time)
            : analyze2026(format, design, time),
        ),
      90,
    )
    return () => window.clearTimeout(t)
  }, [design, format, fontsReady, time])

  const updateSpeaker = (id: string, patch: Partial<Speaker>) =>
    setDesign((d) => ({
      ...d,
      speakers: d.speakers.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }))

  const onAdjust = React.useCallback(
    (id: string, key: FormatKey, adjust: PhotoAdjust) =>
      setDesign((d) => ({
        ...d,
        speakers: d.speakers.map((s) => {
          if (s.id !== id) return s
          return { ...s, adjust: { ...s.adjust, [key]: adjust } }
        }),
      })),
    [],
  )

  const onTagMove = React.useCallback(
    (id: string, key: FormatKey, offset: TagOffset) =>
      setDesign((d) => ({
        ...d,
        speakers: d.speakers.map((s) => {
          if (s.id !== id) return s
          return { ...s, tag: { ...s.tag, [key]: offset } }
        }),
      })),
    [],
  )

  /** Clears every photo nudge, so photos snap back. */
  const snapAll = () =>
    setDesign((d) => ({
      ...d,
      speakers: d.speakers.map((s) => ({ ...s, adjust: defaultAdjust() })),
    }))

  /** Switches what's being made, showing a size that suits it. */
  const setKind = (kind: DesignKind) => {
    setDesign((d) => applyKind(d, kind))
    if (kind === 'cover') setFormat('cover')
    else if (kind === 'thumbnail') setFormat('thumb')
    else if (kind === 'showcase' && kind !== design.kind) setFormat('wide')
    else if (!KIND_FORMATS[kind].includes(format)) setFormat('square')
  }

  /**
   * Applies the user's saved positions when the photos haven't been moved,
   * after a change of style or speaker count.
   */
  const withDefaults = (before: DesignState, next: DesignState) =>
    allAtDefault(before) ? withSavedPositions(next) : next

  const setHeadshots = (headshots: HeadshotStyle) =>
    setDesign((d) => withDefaults(d, { ...d, headshots }))

  const markFace = (id: string, framing: Framing) =>
    setPhotos((p) =>
      p[id] ? { ...p, [id]: { ...p[id], framing, framingMeasured: true } } : p,
    )

  // Whether there are saved positions for this style and speaker count.
  const [savedVersion, setSavedVersion] = React.useState(0)
  const speakerCount = design.speakers.length
  // Read only once hydrated, so the server render never touches storage.
  const hasSaved = React.useMemo(
    () =>
      hydrated &&
      savedVersion >= 0 &&
      savedPositions({
        headshots: design.headshots,
        speakers: Array.from({ length: speakerCount }) as Speaker[],
      }) !== null,
    [design.headshots, speakerCount, savedVersion, hydrated],
  )

  const copyToSimilar = () => {
    const to = similarSizes(format, KIND_FORMATS[design.kind])
    setDesign((d) => copyNudges(d, format, to))
    toast.success(
      `Used ${FORMATS[format].label}’s positions in ${to.map((k) => FORMATS[k].label).join(' and ')}`,
    )
  }
  const saveAsDefault = () => {
    savePositions(design)
    setSavedVersion((v) => v + 1)
    toast.success('Saved as your default', {
      description: `For ${design.speakers.length} speaker${design.speakers.length > 1 ? 's' : ''} in this style, in this browser.`,
    })
  }
  const useSaved = () => setDesign((d) => withSavedPositions(d))
  const forgetSaved = () => {
    clearPositions(design)
    setSavedVersion((v) => v + 1)
  }

  /** Switches the landscape layout, showing a size it applies to. */
  const setWideLayout = (wideLayout: WideLayout) => {
    update({ wideLayout })
    if (!hasTextOnTop(format)) setFormat('wide')
  }

  const addSpeaker = () =>
    setDesign((d) =>
      d.speakers.length >= MAX_SPEAKERS
        ? d
        : withDefaults(d, { ...d, speakers: [...d.speakers, createSpeaker()] }),
    )

  const removeSpeaker = (id: string) => {
    setDesign((d) =>
      withDefaults(d, {
        ...d,
        speakers: d.speakers.filter((s) => s.id !== id),
      }),
    )
    setPhotos((p) => {
      const next = { ...p }
      delete next[id]
      return next
    })
  }

  const moveSpeaker = (id: string, dir: -1 | 1) =>
    setDesign((d) => {
      const i = d.speakers.findIndex((s) => s.id === id)
      const j = i + dir
      if (i < 0 || j < 0 || j >= d.speakers.length) return d
      const speakers = [...d.speakers]
      ;[speakers[i], speakers[j]] = [speakers[j], speakers[i]]
      return { ...d, speakers }
    })

  const runRemoval = async (id: string, asset: PhotoAsset) => {
    setPhotos((p) =>
      p[id]?.source === asset.source
        ? { ...p, [id]: { ...p[id], status: 'removing', error: undefined } }
        : p,
    )
    setRemoval((r) => ({
      ...r,
      [id]: { label: 'Loading background remover…' },
    }))
    try {
      const cut = await removeBackground(asset.source, (prog) =>
        setRemoval((r) => ({
          ...r,
          [id]:
            prog.stage === 'download'
              ? {
                  label: 'Downloading model (first time only)…',
                  progress: prog.progress,
                }
              : { label: 'Removing background…' },
        })),
      )
      setPhotos((p) =>
        p[id]?.source === asset.source
          ? { ...p, [id]: withCutout(p[id], cut) }
          : p,
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setPhotos((p) =>
        p[id]?.source === asset.source
          ? { ...p, [id]: { ...p[id], status: 'error', error: message } }
          : p,
      )
    } finally {
      setRemoval((r) => {
        const next = { ...r }
        delete next[id]
        return next
      })
    }
  }

  const onUpload = async (id: string, file: File) => {
    try {
      const source = await fileToCanvas(file)
      const asset = createPhotoAsset(source)
      updateSpeaker(id, { teamId: null })
      setPhotos((p) => ({ ...p, [id]: asset }))
      if (!asset.uploadedCutout && autoRemove) void runRemoval(id, asset)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'That photo could not be used.',
      )
    }
  }

  const setPhotoMode = (id: string, mode: PhotoMode) =>
    setPhotos((p) => (p[id] ? { ...p, [id]: withMode(p[id], mode) } : p))

  const pickTeamMember = (id: string, member: TeamMember) =>
    setDesign((d) => ({
      ...d,
      speakers: d.speakers.map((s) => {
        if (s.id !== id) return s
        // Fill in the name and role unless the user already typed their own.
        const keepName = s.name.trim() && !findTeamMemberByName(s.name)
        return {
          ...s,
          teamId: member.id,
          name: keepName ? s.name : member.name,
          role: keepName || s.role.trim() ? s.role : member.role,
        }
      }),
    }))

  /** Thumbnails: picking a look; the gradient look suits a sticker outline. */
  const setThumbLook = (thumbLook: ThumbLook) =>
    setDesign((d) =>
      d.thumbLook === thumbLook
        ? d
        : {
            ...d,
            thumbLook,
            thumbOutline: thumbLook === 'gradient' ? true : d.thumbOutline,
          },
    )

  const applyTouchUp = (id: string, cutout: HTMLCanvasElement) =>
    setPhotos((p) => (p[id] ? { ...p, [id]: withCutout(p[id], cutout) } : p))

  const clearPhoto = (id: string) => {
    updateSpeaker(id, { teamId: null })
    setPhotos((p) => {
      const next = { ...p }
      delete next[id]
      return next
    })
  }

  const ensureFonts = async () => {
    try {
      await Promise.all(CANVAS_FONTS.map((f) => document.fonts.load(f)))
    } catch {
      // Fall back to whatever fonts are available.
    }
  }

  const download = async (key: FormatKey) => {
    setExporting(key)
    try {
      await ensureFonts()
      const image = await downloadCanvas(
        renderToCanvas(key, design, photos, timeRef.current),
        design,
        key,
        sizeLimit,
      )
      const message = `Downloaded ${FORMATS[key].label} (${FORMATS[key].w}×${FORMATS[key].h})`
      if (image.over) {
        toast.warning(message, {
          description: `${describeImage(key, image)}. This is the smallest it can go and it is still over ${limitLabel(sizeLimit).replace('Under ', '')}.`,
        })
      } else {
        toast.success(message, { description: describeImage(key, image) })
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Download failed.')
    } finally {
      setExporting(null)
    }
  }

  const downloadAll = async () => {
    setExporting('all')
    try {
      await ensureFonts()
      const over: string[] = []
      let jpegs = 0
      const keys = KIND_FORMATS[design.kind]
      for (const key of keys) {
        const image = await downloadCanvas(
          renderToCanvas(key, design, photos, timeRef.current),
          design,
          key,
          sizeLimit,
        )
        if (image.over) over.push(FORMATS[key].label)
        if (image.type === 'image/jpeg') jpegs++
        // Small gap so browsers treat these as separate downloads.
        await new Promise((r) => window.setTimeout(r, 350))
      }
      const message =
        keys.length > 1
          ? `Downloaded ${keys.length} sizes`
          : `Downloaded ${FORMATS[keys[0]].label}`
      if (over.length) {
        toast.warning(message, {
          description: `${over.join(', ')} couldn’t get ${limitLabel(sizeLimit).toLowerCase()}.`,
        })
      } else if (sizeLimit !== 'none') {
        toast.success(message, {
          description: jpegs
            ? `All ${limitLabel(sizeLimit).toLowerCase()}; ${jpegs} saved as JPEG to fit.`
            : `All ${limitLabel(sizeLimit).toLowerCase()} as PNG.`,
        })
      } else {
        toast.success(message)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Download failed.')
    } finally {
      setExporting(null)
    }
  }

  /** Records one loop of the animated artwork at the selected size. */
  const downloadVideo = async () => {
    if (recording !== null) return
    const fmt = FORMATS[format]
    const canvas = document.createElement('canvas')
    canvas.width = fmt.w
    canvas.height = fmt.h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    setRecording(0)
    try {
      await ensureFonts()
      const snapshot = design
      // One text color for the whole loop: the one for the frame shown.
      const toneT = timeRef.current
      const { blob, ext } = await recordLoop(
        canvas,
        snapshot.gradientSpec.loop,
        (t) =>
          renderTemplate(ctx, format, snapshot, {
            scale: 1,
            photos,
            t,
            live: true,
            toneT,
          }),
        setRecording,
      )
      saveBlob(
        `${baseName(snapshot)}-${format}-${fmt.w}x${fmt.h}-${snapshot.gradientSpec.loop}s.${ext}`,
        blob,
      )
      toast.success(`Saved a ${snapshot.gradientSpec.loop}s video loop`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Recording failed.')
    } finally {
      setRecording(null)
    }
  }

  const downloadEmbed = () => {
    saveBlob(
      `${baseName(design)}-gradient.html`,
      new Blob([embedHtml(design.gradientSpec)], { type: 'text/html' }),
    )
    toast.success('Saved the HTML embed')
  }

  const downloadPreset = () => {
    const data = presetJson(design, format, report?.textTone ?? null)
    saveBlob(
      `${baseName(design)}-preset.json`,
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    )
    toast.success('Saved Preset JSON')
  }

  const importPreset = async (file: File) => {
    try {
      const result = readPresetJson(JSON.parse(await file.text()), design)
      if (!result) {
        toast.error('That file has no design or gradient settings in it.')
        return
      }
      setDesign(result.design)
      if (result.format) setFormat(result.format)
      toast.success(`Opened ${file.name}`)
    } catch {
      toast.error('That file isn’t valid Preset JSON.')
    }
  }

  const startOver = () => {
    if (
      !window.confirm(
        'Start over? This restores the default text and settings and removes all photos.',
      )
    )
      return
    clearSavedDesign()
    setDesign(createDefaultDesign())
    setOpenTemplate(null)
    setPhotos({})
    setFormat('square')
    timeRef.current = 0
    setTime(0)
    setPlaying(false)
  }

  /** A small JPEG of the design for the template library. */
  const previewOf = async (d: DesignState) => {
    await ensureFonts()
    // Only photos from the brand kit, which are already saved with it.
    const kitPhotos = Object.fromEntries(
      Object.entries(photos).filter(([, p]) => p?.teamId),
    )
    const key = KIND_FORMATS[d.kind][0]
    const full = renderToCanvas(key, d, kitPhotos, timeRef.current)
    const k = 360 / Math.max(full.width, full.height)
    const c = document.createElement('canvas')
    c.width = Math.round(full.width * k)
    c.height = Math.round(full.height * k)
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(full, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.8)
  }

  const saveTemplate = async (name: string, asNew: boolean) => {
    setSavingTemplate(true)
    try {
      const body = {
        name,
        design,
        preview: await previewOf(design).catch(() => null),
        brandKitId: isSaved(brands.active) ? brands.active.id : null,
      }
      const saved =
        !asNew && openTemplate
          ? await updateTemplate(openTemplate.id, body)
          : await createTemplate(body)
      setTemplates((list) => [saved, ...list.filter((t) => t.id !== saved.id)])
      setOpenTemplate({ id: saved.id, name: saved.name })
      toast.success(`Saved the template “${saved.name}”`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Saving failed.')
    } finally {
      setSavingTemplate(false)
    }
  }

  const openSavedTemplate = async (t: SavedTemplate) => {
    const next = parseDesign(t.design)
    if (!next) {
      toast.error('That template couldn’t be opened.')
      return
    }
    // The template's own brand kit, so its colors and logo match.
    const kit = brands.kits.find((k) => k.id === t.brandKitId) ?? STARTER_KIT
    await brands.use(kit, false)
    setDesign(next)
    setPhotos((p) =>
      Object.fromEntries(
        Object.entries(p).filter(([id]) =>
          next.speakers.some((s) => s.id === id),
        ),
      ),
    )
    setOpenTemplate({ id: t.id, name: t.name })
    if (!KIND_FORMATS[next.kind].includes(format))
      setFormat(KIND_FORMATS[next.kind][0])
    toast.success(`Opened “${t.name}”`, {
      description: 'Add the photos, then make it this one’s.',
    })
    setStep('content')
  }

  const removeTemplate = async (t: SavedTemplate) => {
    if (!window.confirm(`Delete the template “${t.name}”?`)) return
    try {
      await deleteTemplate(t.id)
      setTemplates((list) => list.filter((x) => x.id !== t.id))
      if (openTemplate?.id === t.id) setOpenTemplate(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Deleting failed.')
    }
  }

  /** Adds a speaker's photo, name and role to the brand kit's people. */
  const saveToBrand = async (sp: Speaker) => {
    const photo = photos[sp.id]
    if (!photo) return
    const person = personFromPhoto(photo, sp.name, sp.role)
    const kit = brands.active
    const next: BrandKit = {
      ...fromStarter(kit),
      people: [...fromStarter(kit).people, person],
    }
    if (next.people.length > 24) {
      toast.error('A brand kit holds up to 24 people.')
      return
    }
    // Link the speaker to the person, so the photo comes back after a reload.
    updateSpeaker(sp.id, { teamId: person.id })
    setPhotos((p) =>
      p[sp.id] ? { ...p, [sp.id]: { ...p[sp.id], teamId: person.id } } : p,
    )
    if (auth.user && isSaved(kit)) {
      try {
        await brands.save(next)
        toast.success(`Saved ${person.name || 'this person'} to ${kit.name}`)
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Saving failed.')
      }
      return
    }
    // No saved kit yet: open one with this person in it, ready to save.
    startEditing(true, {
      ...next,
      id: DRAFT_ID,
      name: isSaved(kit) || kit.id === DRAFT_ID ? kit.name : 'My brand',
    })
    toast.success(`Added ${person.name || 'this person'} to a new brand kit`, {
      description: auth.user
        ? 'Name it and save it to keep them.'
        : 'Sign in and save it to keep them.',
    })
  }

  const missingPhotos = design.speakers.filter((s) => !photos[s.id]).length
  const anyNudged = design.speakers.some((sp) =>
    Object.values(sp.adjust).some(
      (a) => a.x !== 0 || a.y !== 0 || a.scale !== 1,
    ),
  )
  const f = FORMATS[format]
  const kindFormats = KIND_FORMATS[design.kind]
  const kindRatios = ratiosFor(design.kind)
  const hasSpeakers = design.kind !== 'cover'
  const isThumb = design.kind === 'thumbnail'
  const hasLayout = design.kind === 'event' || design.kind === 'showcase'
  const similar = similarSizes(format, kindFormats)
  const autoRing = ringColorOf(design)
  const headshotLabel =
    HEADSHOT_STYLES.find((h) => h.value === design.headshots)?.label ?? ''
  const presetIndex = matchPreset(design.gradientSpec)
  const canRecord = React.useMemo(
    () => (hydrated ? videoType() !== null : true),
    [hydrated],
  )
  const artwork: ArtworkSwatch = {
    name: 'Gradient',
    colors: design.gradientSpec.colors,
  }

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <header className="flex items-center justify-between gap-4 border-b border-border bg-card px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <BrandMark className="h-7 w-auto shrink-0 text-primary" />
          <h1 className="truncate font-mono text-[15px] font-semibold tracking-[-0.04em]">
            {APP.name}
          </h1>
          <span className="hidden shrink-0 text-[12px] text-muted-foreground lg:inline">
            {APP.tagline}
          </span>
          <button
            type="button"
            onClick={() => goTo('start')}
            title="Change the brand kit"
            className="hidden min-w-0 truncate rounded-full border border-border px-2.5 py-0.5 text-[12px] text-muted-foreground transition-colors hover:border-foreground hover:text-foreground sm:block"
          >
            {brands.active.name}
          </button>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          <AccountMenu
            user={auth.user}
            ready={auth.ready}
            onSignIn={() => askSignIn()}
          />
          <Button
            size="sm"
            className="rounded-full"
            disabled={exporting !== null}
            onClick={() => download(format)}
          >
            <Download />
            <span className="hidden sm:inline">
              {exporting === format ? 'Preparing…' : `Download ${f.label}`}
            </span>
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
        {/* Controls */}
        <aside
          aria-label="Graphic settings"
          className="order-2 border-border bg-card px-4 pb-10 sm:px-5 lg:order-none lg:overflow-y-auto lg:border-r"
        >
          {editing ? (
            <BrandKitEditor
              kit={editing.draft}
              isNew={editing.isNew}
              example={editing.example}
              signedIn={!!auth.user}
              saving={brands.saving}
              onChange={editDraft}
              onSave={saveDraft}
              onCancel={cancelEditing}
              onDelete={
                editing.example
                  ? brands.isEdited(editing.draft.id)
                    ? () => void resetExampleKit(editing.draft)
                    : undefined
                  : isSaved(editing.draft)
                    ? () => void deleteBrand(editing.draft)
                    : undefined
              }
              onSignIn={() =>
                askSignIn('Sign in to save your brand kit. It’s free.')
              }
            />
          ) : (
            <>
              <StepNav step={step} onChange={goTo} />

              {step === 'start' ? (
                <>
                  <Section title="Brand kit">
                    <BrandKitPicker
                      examples={brands.examples}
                      kits={brands.kits}
                      active={brands.active}
                      signedIn={!!auth.user}
                      onUse={(kit) => {
                        if (kit.id === brands.active.id) return
                        setRecolor(null)
                        void brands.use(kit)
                      }}
                      onColor={quickColor}
                      changed={!!recolor}
                      saving={brands.saving}
                      onSaveColors={() => void saveColors()}
                      onUndoColors={undoColors}
                      onEdit={() => startEditing(false)}
                      onEditExample={admin ? editExample : undefined}
                      onNew={() => startEditing(true)}
                      onSignIn={() => askSignIn()}
                    />
                  </Section>

                  <Section title="What are you making?">
                    <OptionCards<DesignKind>
                      label="What are you making?"
                      columns={4}
                      value={design.kind}
                      onChange={setKind}
                      options={DESIGN_KINDS.map((k) => ({
                        value: k.value,
                        label: k.label,
                        hint: k.hint,
                        diagram: KIND_DIAGRAMS[k.value],
                      }))}
                    />
                    <p className="-mt-1 text-[11px] leading-snug text-muted-foreground">
                      {DESIGN_KINDS.find((k) => k.value === design.kind)?.hint}.{' '}
                      {design.kind === 'cover'
                        ? 'One 3000 × 3000 size, readable at thumbnail size.'
                        : isThumb
                          ? 'One 1280 × 720 size. YouTube takes thumbnails up to 2 MB, so set Image file size to Under 2 MB.'
                          : `${kindFormats.length} sizes.`}
                    </p>
                  </Section>

                  <Section
                    title="Start from"
                    action={
                      <Button
                        variant="ghost"
                        size="xs"
                        className="rounded-full"
                        onClick={startOver}
                      >
                        <RotateCcw />
                        Blank design
                      </Button>
                    }
                  >
                    {auth.user ? (
                      <TemplateLibrary
                        templates={templates}
                        openId={openTemplate?.id ?? null}
                        loading={templatesLoading}
                        onOpen={(t) => void openSavedTemplate(t)}
                        onDelete={(t) => void removeTemplate(t)}
                      />
                    ) : (
                      <p className="rounded-lg border border-dashed border-border p-3 text-[12px] leading-snug text-muted-foreground">
                        Keep finished designs as templates and start the next
                        one from them.{' '}
                        <button
                          type="button"
                          onClick={() => askSignIn()}
                          className="text-foreground underline-offset-2 hover:underline"
                        >
                          Sign in
                        </button>{' '}
                        to save templates. Your current design is always kept in
                        this browser.
                      </p>
                    )}
                    <Button
                      variant="outline"
                      size="xs"
                      className="rounded-full"
                      onClick={() => importRef.current?.click()}
                    >
                      <FileUp />
                      Open Preset JSON
                    </Button>
                  </Section>
                </>
              ) : null}

              {step === 'content' ? (
                <>
                  <Section
                    title={
                      design.kind === 'cover'
                        ? 'Cover'
                        : design.kind === 'showcase'
                          ? 'Showcase'
                          : isThumb
                            ? 'Thumbnail text'
                            : 'Event'
                    }
                  >
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="title"
                        className="text-xs text-muted-foreground"
                      >
                        {design.kind === 'cover'
                          ? 'Show name'
                          : isThumb
                            ? 'Series or event'
                            : 'Label'}{' '}
                        <span className="font-normal">
                          {design.kind === 'cover'
                            ? '(small caps above the topic)'
                            : isThumb
                              ? '(in the outlined box, optional)'
                              : '(small caps above the headline, optional)'}
                        </span>
                      </Label>
                      <Input
                        id="title"
                        value={design.title}
                        maxLength={60}
                        onChange={(e) => update({ title: e.target.value })}
                      />
                      {isThumb ? (
                        <ToggleRow
                          id="thumb-label-box"
                          label="Box around the series name"
                          hint="Off sets the name on its own, with the small line above it."
                          checked={design.thumbLabelBox}
                          onChange={(v) => update({ thumbLabelBox: v })}
                        />
                      ) : null}
                    </div>
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="subtitle"
                        className="text-xs text-muted-foreground"
                      >
                        {design.kind === 'cover' ? 'Episode topic' : 'Headline'}
                        {design.kind === 'cover' || isThumb ? (
                          <span className="font-normal">
                            {' '}
                            (a few words read best)
                          </span>
                        ) : null}
                      </Label>
                      <Textarea
                        id="subtitle"
                        rows={2}
                        value={design.subtitle}
                        maxLength={120}
                        onChange={(e) => update({ subtitle: e.target.value })}
                      />
                      {isThumb ? (
                        <p className="text-[11px] leading-snug text-muted-foreground">
                          Wrap words in asterisks, as in “Ship it with *AI
                          agents*”, to set them on an accent-colored chip.
                        </p>
                      ) : null}
                    </div>
                    {design.kind === 'cover' ? (
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="episode"
                          className="text-xs text-muted-foreground"
                        >
                          Episode number{' '}
                          <span className="font-normal">(optional)</span>
                        </Label>
                        <Input
                          id="episode"
                          value={design.episode}
                          maxLength={16}
                          placeholder="EP 12"
                          onChange={(e) => update({ episode: e.target.value })}
                        />
                      </div>
                    ) : (
                      <>
                        {!isThumb ? (
                          <div className="space-y-1.5">
                            <Label
                              htmlFor="body"
                              className="text-xs text-muted-foreground"
                            >
                              Body{' '}
                              <span className="font-normal">(optional)</span>
                            </Label>
                            <Textarea
                              id="body"
                              rows={2}
                              value={design.body}
                              maxLength={240}
                              placeholder="A sentence or two under the headline"
                              onChange={(e) => update({ body: e.target.value })}
                            />
                          </div>
                        ) : null}
                        <div className="space-y-1.5">
                          <Label
                            htmlFor="details"
                            className="text-xs text-muted-foreground"
                          >
                            {isThumb ? 'Small line' : 'Date and time'}{' '}
                            <span className="font-normal">
                              {isThumb
                                ? '(set into the box’s top edge, optional)'
                                : '(optional)'}
                            </span>
                          </Label>
                          <Input
                            id="details"
                            value={design.details}
                            maxLength={60}
                            placeholder={
                              isThumb
                                ? 'Live workshop'
                                : 'Thu, Dec 4 · 9am PT · Live on YouTube'
                            }
                            onChange={(e) =>
                              update({ details: e.target.value })
                            }
                          />
                        </div>
                      </>
                    )}
                  </Section>

                  {hasSpeakers ? (
                    <Section
                      title={`${design.kind === 'showcase' ? 'Guests' : 'Speakers'} (${design.speakers.length}/${MAX_SPEAKERS})`}
                      action={
                        <Button
                          variant="outline"
                          size="xs"
                          className="rounded-full"
                          disabled={design.speakers.length >= MAX_SPEAKERS}
                          onClick={addSpeaker}
                        >
                          <Plus />
                          {design.kind === 'showcase'
                            ? 'Add guest'
                            : 'Add speaker'}
                        </Button>
                      }
                    >
                      {design.speakers.length === 0 ? (
                        <p className="rounded-lg border border-dashed border-border p-4 text-center text-[13px] text-muted-foreground">
                          No speakers. The graphic shows only the title. Add a
                          speaker to include photos and name tags.
                        </p>
                      ) : null}
                      {design.speakers.map((sp, i) => (
                        <SpeakerEditor
                          key={sp.id}
                          speaker={sp}
                          index={i}
                          total={design.speakers.length}
                          photo={photos[sp.id]}
                          removal={removal[sp.id]}
                          format={format}
                          blackAndWhite={design.blackAndWhite}
                          snap={design.snap}
                          headshots={design.headshots}
                          artwork={artwork}
                          onChange={(patch) => updateSpeaker(sp.id, patch)}
                          onRemove={() => removeSpeaker(sp.id)}
                          onMove={(dir) => moveSpeaker(sp.id, dir)}
                          onUpload={(file) => onUpload(sp.id, file)}
                          onRemoveBackground={() => {
                            const asset = photos[sp.id]
                            if (asset) void runRemoval(sp.id, asset)
                          }}
                          onSetMode={(mode) => setPhotoMode(sp.id, mode)}
                          onClearPhoto={() => clearPhoto(sp.id)}
                          onPickTeam={(member) => pickTeamMember(sp.id, member)}
                          onTouchUp={(cutout) => applyTouchUp(sp.id, cutout)}
                          onMarkFace={(framing) => markFace(sp.id, framing)}
                          onSaveToBrand={() => void saveToBrand(sp)}
                        />
                      ))}
                      <div className="pt-1">
                        <ToggleRow
                          id="auto-remove"
                          label="Remove photo backgrounds automatically"
                          hint="Runs in your browser. Photos are never uploaded. Use Touch up to clean up what it misses."
                          checked={autoRemove}
                          onChange={setAutoRemove}
                        />
                      </div>
                    </Section>
                  ) : null}
                </>
              ) : null}

              {step === 'layout' ? (
                <>
                  {isThumb ? (
                    <Section title="Thumbnail look">
                      <div>
                        <OptionCards<ThumbLook>
                          label="Thumbnail look"
                          columns={3}
                          value={design.thumbLook}
                          onChange={setThumbLook}
                          options={THUMB_LOOKS.map((l) => ({
                            value: l.value,
                            label: l.label,
                            hint: l.hint,
                            diagram: THUMB_LOOK_DIAGRAMS[l.value],
                          }))}
                        />
                        <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                          {
                            THUMB_LOOKS.find(
                              (l) => l.value === design.thumbLook,
                            )?.hint
                          }
                          .
                        </p>
                      </div>
                      <div>
                        <div className="mb-2 text-xs text-muted-foreground">
                          Speaker position
                        </div>
                        <Segmented<ThumbSpeaker>
                          label="Speaker position"
                          value={
                            design.thumbLook === 'portrait' &&
                            design.thumbSpeaker === 'center'
                              ? 'left'
                              : design.thumbSpeaker
                          }
                          onChange={(thumbSpeaker) => update({ thumbSpeaker })}
                          options={
                            design.thumbLook === 'portrait'
                              ? THUMB_SPEAKERS.filter(
                                  (o) => o.value !== 'center',
                                )
                              : THUMB_SPEAKERS
                          }
                        />
                        <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                          {design.thumbLook === 'banner'
                            ? 'The band runs across the speaker. Its headline is centered with the speaker in the middle, and starts on the left otherwise.'
                            : design.thumbLook === 'portrait'
                              ? 'The photo takes one half and the headline the other. Photos that keep their background fade into the gradient. Add line breaks to choose how the headline stacks.'
                              : 'The headline goes over the speaker in the middle, or beside them.'}
                        </p>
                      </div>
                    </Section>
                  ) : null}

                  {hasLayout ? (
                    <Section title="Speakers">
                      <div>
                        <div className="mb-2 text-xs text-muted-foreground">
                          Headshots
                        </div>
                        <OptionCards<HeadshotStyle>
                          label="Headshot style"
                          columns={5}
                          value={design.headshots}
                          onChange={setHeadshots}
                          options={HEADSHOT_STYLES.map((h) => ({
                            value: h.value,
                            label: h.label,
                            hint: h.hint,
                            diagram: HEADSHOT_DIAGRAMS[h.value],
                          }))}
                        />
                        <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                          {
                            HEADSHOT_STYLES.find(
                              (h) => h.value === design.headshots,
                            )?.hint
                          }
                          .{' '}
                          {design.headshots === 'lineup' ||
                          design.headshots === 'group'
                            ? 'Faces are sized for the number of speakers.'
                            : design.headshots === 'spotlight'
                              ? 'Put the main guest first.'
                              : 'Faces are centered in their frames automatically.'}
                        </p>
                      </div>
                      {design.headshots === 'circles' ? (
                        <ToggleRow
                          id="pop-out"
                          label="Heads rise out of the circles"
                          hint="For cut-outs: shows the face larger, with the top of the head over the ring."
                          checked={design.popOut}
                          onChange={(v) => update({ popOut: v })}
                        />
                      ) : null}
                      <div>
                        <div className="mb-2 text-xs text-muted-foreground">
                          Wide, 16:9 and Social card
                        </div>
                        <OptionCards<WideLayout>
                          label="Layout for Wide, 16:9 and Social card"
                          columns={2}
                          value={design.wideLayout}
                          onChange={setWideLayout}
                          options={WIDE_LAYOUTS.map((l) => ({
                            value: l.value,
                            label: l.label,
                            hint: l.hint,
                            diagram: WIDE_DIAGRAMS[l.value],
                          }))}
                        />
                        <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                          The other sizes always have the text on top.
                        </p>
                      </div>
                    </Section>
                  ) : null}

                  <Section title="Placement">
                    {!isThumb ? (
                      <div>
                        <div className="mb-2 text-xs text-muted-foreground">
                          Position
                        </div>
                        <Segmented<TextPosition>
                          label="Text position"
                          value={design.textPosition}
                          onChange={(textPosition) => update({ textPosition })}
                          options={TEXT_POSITIONS.map((p) => ({
                            value: p.value,
                            label: p.label,
                            title: p.hint,
                          }))}
                        />
                      </div>
                    ) : null}
                    {design.logo2026 !== 'none' ? (
                      <>
                        {!isThumb && design.textPosition === 'topcenter' ? (
                          <ToggleRow
                            id="logo-beside-label"
                            label="Next to the label"
                            hint="Sets the logo beside the label, centered with it above the headline. With no label, the logo stays in its corner."
                            checked={design.logoBesideLabel}
                            onChange={(v) => update({ logoBesideLabel: v })}
                          />
                        ) : null}
                        {!logoBesideLabel(design) ? (
                          <div>
                            <div className="mb-2 text-xs text-muted-foreground">
                              Logo position
                            </div>
                            {isThumb ? (
                              <>
                                <Segmented<LogoPosition>
                                  label="Logo position"
                                  value={
                                    `t${design.logoPosition[1]}` as LogoPosition
                                  }
                                  onChange={(logoPosition) =>
                                    update({ logoPosition })
                                  }
                                  options={LOGO_POSITIONS.filter(
                                    (p) => p.value[0] === 't',
                                  )}
                                />
                                <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                                  The series box takes the other top corner.
                                </p>
                              </>
                            ) : (
                              <Segmented<LogoPosition>
                                label="Logo position"
                                value={design.logoPosition}
                                onChange={(logoPosition) =>
                                  update({ logoPosition })
                                }
                                options={LOGO_POSITIONS}
                              />
                            )}
                          </div>
                        ) : null}
                      </>
                    ) : null}
                    {hasSpeakers ? (
                      <>
                        {!isThumb &&
                        (design.headshots === 'lineup' ||
                          design.headshots === 'group') ? (
                          <ToggleRow
                            id="snap"
                            label="Snap photos to fit"
                            hint="Sizes every speaker to the same face size, lines faces up, and keeps them clear of the text and logo. Longer text makes photos smaller."
                            checked={design.snap}
                            onChange={(v) => update({ snap: v })}
                          />
                        ) : null}
                        {!isThumb ? (
                          <ToggleRow
                            id="front"
                            label="Photos in front of the text"
                            hint="Lets photos overlap a long headline."
                            checked={design.photosInFront}
                            onChange={(v) => update({ photosInFront: v })}
                          />
                        ) : null}
                      </>
                    ) : null}
                  </Section>

                  {hasSpeakers && design.speakers.length > 0 ? (
                    <Section title="Fine-tune photos">
                      {design.speakers.length > 0 ? (
                        <div className="space-y-2 rounded-lg border border-border p-3">
                          <div className="text-xs text-muted-foreground">
                            Photo positions
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {anyNudged ? (
                              <Button
                                variant="outline"
                                size="xs"
                                className="rounded-full"
                                title="Undo moves and resizing for every speaker in every size"
                                onClick={snapAll}
                              >
                                <Magnet />
                                Snap all back
                              </Button>
                            ) : null}
                            {similar.length && hasNudges(design, format) ? (
                              <Button
                                variant="outline"
                                size="xs"
                                className="rounded-full"
                                title={`Copy ${f.label}’s photo and tag positions, scaled, to the sizes with the same shape`}
                                onClick={copyToSimilar}
                              >
                                <Copy />
                                Use in{' '}
                                {similar
                                  .map((k) => FORMATS[k].label)
                                  .join(', ')}
                              </Button>
                            ) : null}
                            {anyNudged ? (
                              <Button
                                variant="outline"
                                size="xs"
                                className="rounded-full"
                                title={`Start new designs with ${design.speakers.length} speaker${design.speakers.length > 1 ? 's' : ''} in ${headshotLabel} from these positions, in every size`}
                                onClick={saveAsDefault}
                              >
                                <Save />
                                Save as my default
                              </Button>
                            ) : null}
                            {hasSaved ? (
                              <>
                                <Button
                                  variant="outline"
                                  size="xs"
                                  className="rounded-full"
                                  title="Move every photo and tag to your saved default"
                                  onClick={useSaved}
                                >
                                  <Bookmark />
                                  Use my default
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  className="rounded-full"
                                  onClick={forgetSaved}
                                >
                                  Forget it
                                </Button>
                              </>
                            ) : null}
                          </div>
                          <p className="text-[11px] leading-snug text-muted-foreground">
                            {hasSaved
                              ? `Your default for ${design.speakers.length} in ${headshotLabel} is applied when you add or remove speakers or change style, unless photos were moved.`
                              : 'Drag or scroll over a photo to adjust it. Save as my default keeps those positions for this many speakers in this style, in this browser.'}
                          </p>
                        </div>
                      ) : null}
                    </Section>
                  ) : null}
                </>
              ) : null}

              {step === 'style' ? (
                <>
                  <Section
                    title="Background"
                    action={
                      presetIndex < 0 ? (
                        <span className="text-[11px] text-muted-foreground">
                          Edited
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] text-muted-foreground">
                          Preset {presetIndex + 1}
                        </span>
                      )
                    }
                  >
                    <div>
                      <p
                        className="-mt-1 mb-2 text-[11px] leading-snug text-muted-foreground"
                        id="gradient-label"
                      >
                        Built from {brands.active.name}’s colors. Pick one to
                        start, then edit, or Shuffle for more.
                      </p>
                      <GradientPicker
                        value={presetIndex}
                        onChange={applyPreset}
                        labelledBy="gradient-label"
                        fontsReady={fontsReady}
                      />
                    </div>
                    <GradientEditor
                      spec={design.gradientSpec}
                      onChange={setGradient}
                      onShuffle={shuffle}
                    />
                  </Section>

                  <Section title="Texture and motion">
                    <TextureEditor
                      spec={design.gradientSpec}
                      onChange={setGradient}
                    />
                  </Section>

                  <Section title="Type">
                    {!isThumb ? (
                      <ToggleRow
                        id="headline-red"
                        label="Accent headline"
                        hint={`Sets the headline in ${PALETTE_NAMES.red}, the brand’s accent. Where it wouldn’t be readable, it stays in the text color.`}
                        checked={design.headlineRed}
                        onChange={(v) => update({ headlineRed: v })}
                      />
                    ) : null}
                    {hasLayout ? (
                      <ToggleRow
                        id="title-box"
                        label="Title box"
                        hint="Sets the text in a dark rounded box with an edge in the ring color, as on the guest showcase."
                        checked={design.titleBox}
                        onChange={(v) => update({ titleBox: v })}
                      />
                    ) : null}
                    <div className="space-y-1">
                      <RangeRow
                        id="title-size"
                        label="Label size"
                        value={design.titleScale}
                        min={0.6}
                        max={1.3}
                        step={0.01}
                        format={percent}
                        onChange={(v) => update({ titleScale: v })}
                      />
                      <RangeRow
                        id="subtitle-size"
                        label="Headline size"
                        value={design.subtitleScale}
                        min={0.6}
                        max={1.4}
                        step={0.01}
                        format={percent}
                        onChange={(v) => update({ subtitleScale: v })}
                      />
                      <RangeRow
                        id="backing"
                        label="Backing"
                        value={design.backing}
                        min={0}
                        max={0.9}
                        step={0.01}
                        format={percent}
                        onChange={(v) => update({ backing: v })}
                      />
                    </div>
                    <p className="-mt-2 text-[11px] leading-snug text-muted-foreground">
                      {isThumb
                        ? 'Backing blends a soft panel into the gradient behind the headline, so it reads over the speaker.'
                        : 'Backing blends a soft panel into the gradient behind the text, for busy or mid-tone gradients.'}
                    </p>
                  </Section>

                  <Section title="Logo">
                    <Segmented
                      label="Logo"
                      value={design.logo2026}
                      onChange={(logo2026) => update({ logo2026 })}
                      options={LOGO_STYLES.map((l) => ({
                        value: l.value,
                        label: l.label,
                        title: l.hint,
                      }))}
                    />
                    <p className="-mt-2 text-[11px] leading-snug text-muted-foreground">
                      {brands.active.logo.full.path ===
                      STARTER_KIT.logo.full.path ? (
                        <>
                          A placeholder logo.{' '}
                          <button
                            type="button"
                            onClick={() => startEditing(false)}
                            className="text-foreground underline-offset-2 hover:underline"
                          >
                            Add yours
                          </button>{' '}
                          in the brand kit.
                        </>
                      ) : (
                        `${brands.active.name}’s logo, in one color.`
                      )}
                    </p>
                    {design.logo2026 !== 'none' ? (
                      <>
                        <div>
                          <div className="mb-2 text-xs text-muted-foreground">
                            Logo color
                          </div>
                          <Segmented<LogoColor>
                            label="Logo color"
                            value={design.logoColor}
                            onChange={(logoColor) => update({ logoColor })}
                            options={LOGO_COLORS.map((c) => ({
                              value: c.value,
                              label: c.label,
                              title: c.hint,
                            }))}
                          />
                          <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                            {design.logoColor === 'auto'
                              ? 'White or black, whichever reads better where the logo sits.'
                              : design.logo2026 === 'tile'
                                ? 'On the tile, the icon is black, or the accent when Accent is chosen.'
                                : 'Check the contrast report below: a fixed color can get lost on some backgrounds.'}
                          </p>
                        </div>
                        <RangeRow
                          id="logo-size"
                          label="Logo size"
                          value={design.logoSize}
                          min={0.03}
                          max={0.2}
                          step={0.005}
                          format={percent}
                          onChange={(v) => update({ logoSize: v })}
                        />
                      </>
                    ) : null}
                  </Section>

                  <Section title="Colors">
                    <div>
                      <div className="mb-2 text-xs text-muted-foreground">
                        Text and logo
                      </div>
                      <Segmented<TextTone>
                        label="Text and logo color"
                        value={design.textTone}
                        onChange={(textTone) => update({ textTone })}
                        options={[
                          {
                            value: 'auto',
                            label: 'Auto',
                            title: 'Light or dark, whichever has more contrast',
                          },
                          { value: 'light', label: PALETTE_NAMES.white },
                          { value: 'dark', label: PALETTE_NAMES.black },
                        ]}
                      />
                      {isThumb ? (
                        <p className="text-[11px] leading-snug text-muted-foreground">
                          Auto keeps the headline white over the speakers, with
                          Backing behind it on the gradient. The series name
                          gets whichever color reads better.
                        </p>
                      ) : null}
                    </div>
                    {isThumb ? (
                      <>
                        <div>
                          <div className="mb-2 text-xs text-muted-foreground">
                            Accent color
                          </div>
                          <AccentPicker
                            label="Accent color"
                            value={design.ringColor}
                            auto={autoRing}
                            onChange={(ringColor) => update({ ringColor })}
                          />
                          <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                            {design.thumbLook === 'banner'
                              ? 'For the highlight chips. The banner’s lettering uses the gradient’s bright colors.'
                              : 'For the highlight chips.'}
                          </p>
                        </div>
                        <ToggleRow
                          id="thumb-outline"
                          label="Sticker outline"
                          hint="Outlines cut-outs in white."
                          checked={design.thumbOutline}
                          onChange={(v) => update({ thumbOutline: v })}
                        />
                      </>
                    ) : null}
                    {design.headshots === 'circles' ||
                    design.headshots === 'spotlight' ? (
                      <div>
                        <div className="mb-2 text-xs text-muted-foreground">
                          Ring color
                        </div>
                        <AccentPicker
                          label="Ring color"
                          value={design.ringColor}
                          auto={autoRing}
                          onChange={(ringColor) => update({ ringColor })}
                        />
                      </div>
                    ) : null}
                    {hasSpeakers ? (
                      <ToggleRow
                        id="bw"
                        label="Black and white photos"
                        checked={design.blackAndWhite}
                        onChange={(v) => update({ blackAndWhite: v })}
                      />
                    ) : null}
                  </Section>
                </>
              ) : null}

              {step === 'export' ? (
                <>
                  <Section title="Check">
                    <ContrastReport report={report} sizeLabel={f.label} />
                  </Section>

                  <Section title="Download">
                    <p className="text-[12px] font-medium text-foreground">
                      {APP.exportCaption}
                    </p>
                    <div>
                      <div className="mb-2 text-xs text-muted-foreground">
                        Image file size
                      </div>
                      <Segmented
                        label="Image file size"
                        value={sizeLimit}
                        onChange={setSizeLimit}
                        options={SIZE_LIMITS.map((l) => ({
                          value: l.value,
                          label: l.label,
                          title: l.hint,
                        }))}
                      />
                      <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                        {sizeLimit === 'none'
                          ? 'Images download as lossless PNG at full size.'
                          : `For uploads that only accept files ${limitLabel(sizeLimit).toLowerCase()}. Images stay PNG when they fit; otherwise they’re saved as JPEG at the highest quality that fits, at full size. Applies to every image download, including all sizes.`}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                        disabled={exporting !== null}
                        onClick={() => download(format)}
                        title={
                          sizeLimit === 'none'
                            ? `${f.label} PNG, ${f.w}×${f.h}`
                            : `${f.label} image ${limitLabel(sizeLimit).toLowerCase()}, ${f.w}×${f.h}`
                        }
                      >
                        <Download />
                        {sizeLimit === 'none' ? 'PNG' : limitLabel(sizeLimit)}
                      </Button>
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-full"
                          disabled={recording !== null || !canRecord}
                          onClick={downloadVideo}
                          title={
                            canRecord
                              ? `A ${design.gradientSpec.loop}s loop at ${f.w}×${f.h}`
                              : 'Video export isn’t supported in this browser'
                          }
                        >
                          <Video />
                          {recording !== null
                            ? `Recording ${Math.round(recording * 100)}%`
                            : 'Video loop'}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-full"
                          onClick={downloadEmbed}
                        >
                          <Code />
                          HTML embed
                        </Button>
                      </>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                        onClick={downloadPreset}
                      >
                        <Braces />
                        Preset JSON
                      </Button>
                      {kindFormats.length > 1 ? (
                        <Button
                          size="sm"
                          className="col-span-2 rounded-full"
                          disabled={exporting !== null}
                          onClick={downloadAll}
                        >
                          <Download />
                          {exporting === 'all'
                            ? 'Preparing…'
                            : `Download all ${kindFormats.length} sizes`}
                        </Button>
                      ) : null}
                    </div>
                    {recording !== null ? (
                      <div
                        className="h-1 overflow-hidden rounded-full bg-muted"
                        role="progressbar"
                        aria-label="Recording video"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(recording * 100)}
                      >
                        <div
                          className="h-full bg-primary"
                          style={{ width: `${recording * 100}%` }}
                        />
                      </div>
                    ) : null}
                    <p className="text-[11px] leading-snug text-muted-foreground">
                      Images and video include everything at the selected size.
                      The video records one loop in real time, so keep this tab
                      open. The HTML embed is the live gradient only, sized to
                      fill its container. Preset JSON saves the design without
                      photos; the gradient generator can open it too.
                    </p>
                  </Section>

                  <Section title="Save as a template">
                    <SaveTemplate
                      key={openTemplate?.id ?? 'new'}
                      signedIn={!!auth.user}
                      open={openTemplate}
                      suggestedName={
                        plainText(design.subtitle || design.title).trim() ||
                        'My template'
                      }
                      brandName={
                        isSaved(brands.active) ? brands.active.name : null
                      }
                      saving={savingTemplate}
                      onSave={saveTemplate}
                      onSignIn={() =>
                        askSignIn('Sign in to save templates. It’s free.')
                      }
                    />
                  </Section>
                </>
              ) : null}

              <StepFooter step={step} onChange={goTo} />

              <p className="pt-2 text-xs leading-relaxed text-muted-foreground">
                Your design is saved in this browser as you go. Photos stay on
                your device unless you save someone to a brand kit.
              </p>
              <input
                ref={importRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                aria-hidden="true"
                tabIndex={-1}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) void importPreset(file)
                }}
              />
            </>
          )}
        </aside>

        {/* Preview */}
        <main
          aria-label="Preview"
          className="order-1 flex h-[78vh] min-h-[420px] flex-col items-center gap-3 p-4 sm:p-6 lg:order-none lg:h-auto lg:min-h-0 lg:self-stretch"
        >
          <StageCanvas
            format={format}
            design={design}
            photos={photos}
            fontsReady={fontsReady}
            onAdjust={onAdjust}
            onTagMove={onTagMove}
            time={time}
            playing={playing}
            timeRef={timeRef}
            onGradientChange={setGradient}
          />
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <Button
              variant="outline"
              size="xs"
              className="rounded-full"
              aria-pressed={playing}
              title="Play or pause the gradient’s motion (Space)"
              onClick={togglePlay}
            >
              {playing ? <Pause /> : <Play />}
              {playing ? 'Pause' : 'Play'}
            </Button>
            <span className="font-mono text-[11px] text-muted-foreground">
              {f.w} × {f.h} px
              {` · ${modeLabel(design.gradientSpec.mode)} gradient`}
            </span>
          </div>
          <p className="eyebrow text-center text-muted-foreground">
            {isCover(format)
              ? 'Keep the topic to a few words · it should read at 150px'
              : isThumb && missingPhotos === 0
                ? 'Drag a photo to move it · scroll over it to resize · drag it back to snap'
                : missingPhotos > 0
                  ? `${missingPhotos} speaker photo${missingPhotos > 1 ? 's' : ''} missing · placeholders don’t export`
                  : design.headshots === 'circles' ||
                      design.headshots === 'tiles'
                    ? 'Drag a frame to move it · scroll over it to resize · drag a name tag to move it'
                    : design.snap || design.headshots === 'spotlight'
                      ? 'Drag a photo to move it · scroll over it to resize · drag it back to snap · drag a name tag to move it'
                      : 'Drag a photo to move it · scroll over it to resize · drag a name tag to move it'}
          </p>
          <SizesRail
            ratios={kindRatios}
            active={format}
            design={design}
            photos={photos}
            fontsReady={fontsReady}
            exporting={exporting}
            onSelect={setFormat}
            onDownloadAll={downloadAll}
            time={time}
          />
        </main>
      </div>
      <AuthDialog
        open={authOpen || auth.recovering}
        reset={auth.recovering}
        reason={authReason}
        providers={auth.providers}
        onOpenChange={(open) => {
          setAuthOpen(open)
          if (!open) auth.doneRecovering()
        }}
      />
    </div>
  )
}
