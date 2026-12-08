/**
 * The brand kits: the example kits, the signed-in user's saved kits, and the
 * one in use. Switching kits loads its fonts and logo, then applies it to
 * every renderer at once (applyBrand).
 */

import * as React from 'react'
import { toast } from 'sonner'
import { APP } from '@/app.config'
import { EXAMPLE_KITS, STARTER_KIT, exampleById } from '@/brand.config'
import { prepareBrand } from '@/lib/brand/apply'
import { isExample, parseBrandKit, type BrandKit } from '@/lib/brand/kit'
import { applyBrand, getBrand } from '@/lib/template/brand'
import {
  createKit,
  deleteKit,
  listExamples,
  listKits,
  resetExample,
  saveExample,
  updateKit,
  uploadPending,
} from './api'

const KEY = `${APP.storagePrefix}:brand:v1`

/** Kits that aren't saved yet (new, or edited while signed out). */
export const DRAFT_ID = 'draft'

export const isSaved = (kit: BrandKit) => !isExample(kit) && kit.id !== DRAFT_ID

function remember(kit: BrandKit) {
  try {
    // Examples are remembered by ID, so they pick up changes to their files.
    if (isSaved(kit)) localStorage.setItem(KEY, JSON.stringify(kit))
    else if (isExample(kit))
      localStorage.setItem(KEY, JSON.stringify({ id: kit.id }))
    else localStorage.removeItem(KEY)
  } catch {
    // Storage can be full or disabled; the kit just isn't remembered.
  }
}

function recall(): BrandKit | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const v: unknown = JSON.parse(raw)
    const id =
      v && typeof v === 'object' && 'id' in v ? String(v.id) : undefined
    return (id ? exampleById(id) : undefined) ?? parseBrandKit(v, STARTER_KIT)
  } catch {
    return null
  }
}

export function useBrandKits(
  signedIn: boolean,
  authReady: boolean,
  /**
   * Called after the active kit changes, with the kit it replaced and the
   * kit to recolor the design to (the same kit when it shouldn't change).
   */
  onSwitch: (from: BrandKit, to: BrandKit) => void,
) {
  const [kits, setKits] = React.useState<BrandKit[]>([])
  // The example kits: built in, with any an admin has edited swapped in.
  const [edited, setEdited] = React.useState<Record<string, BrandKit>>({})
  const examples = React.useMemo(
    () => EXAMPLE_KITS.map((k) => edited[k.id] ?? k),
    [edited],
  )
  const [active, setActive] = React.useState<BrandKit>(STARTER_KIT)
  const [saving, setSaving] = React.useState(false)
  const onSwitchRef = React.useRef(onSwitch)
  React.useEffect(() => {
    onSwitchRef.current = onSwitch
  })
  // Only the latest switch applies, however long each one takes to load.
  const seq = React.useRef(0)

  /**
   * Makes `kit` the brand in use. With `recolor`, the open design's gradient
   * moves to the new palette's colors (off when the design already uses the
   * kit, as when restoring or opening a template).
   */
  const switchTo = React.useCallback(async (kit: BrandKit, recolor = true) => {
    const n = ++seq.current
    await prepareBrand(kit)
    if (n !== seq.current) return
    const from = getBrand()
    applyBrand(kit)
    setActive(kit)
    remember(kit)
    onSwitchRef.current(from, recolor ? kit : from)
  }, [])

  // The kit in use last time, straight away, before the server answers.
  React.useEffect(() => {
    const kit = recall()
    if (kit) void switchTo(kit, false)
  }, [switchTo])

  // Admins' edits to the example kits, for everyone. If one is in use, it
  // switches to the edited version.
  React.useEffect(() => {
    let cancelled = false
    listExamples()
      .then((list) => {
        if (cancelled) return
        const next: Record<string, BrandKit> = {}
        for (const raw of list) {
          const builtIn = exampleById(raw.id)
          if (builtIn) next[raw.id] = parseBrandKit(raw, builtIn)
        }
        setEdited(next)
        const fresh = next[getBrand().id]
        if (fresh) void switchTo(fresh, false)
      })
      .catch(() => undefined) // The built-in examples still work.
    return () => {
      cancelled = true
    }
  }, [switchTo])

  // Signed in: fetch the saved kits. Signed out: back to the starter.
  React.useEffect(() => {
    if (!authReady) return
    if (!signedIn) {
      if (isSaved(getBrand())) void switchTo(STARTER_KIT)
      return
    }
    let cancelled = false
    listKits()
      .then((list) => {
        if (cancelled) return
        const parsed = list.map((k) => parseBrandKit(k, STARTER_KIT))
        setKits(parsed)
        const current = getBrand()
        const fresh = parsed.find((k) => k.id === current.id)
        if (fresh) void switchTo(fresh)
        else if (isSaved(current)) void switchTo(STARTER_KIT)
      })
      .catch((err: unknown) =>
        toast.error(err instanceof Error ? err.message : String(err)),
      )
    return () => {
      cancelled = true
    }
  }, [signedIn, authReady, switchTo])

  /** Uploads any new images, saves the kit and keeps using it. */
  const save = async (kit: BrandKit) => {
    setSaving(true)
    try {
      const uploaded = await uploadPending(kit)
      const exists = kits.some((k) => k.id === kit.id)
      const saved = parseBrandKit(
        exists ? await updateKit(uploaded) : await createKit(uploaded),
        STARTER_KIT,
      )
      setKits((list) =>
        exists
          ? list.map((k) => (k.id === saved.id ? saved : k))
          : [saved, ...list],
      )
      await switchTo(saved)
      return saved
    } finally {
      setSaving(false)
    }
  }

  /** Admins only: saves an example kit for everyone and keeps using it. */
  const publishExample = async (kit: BrandKit) => {
    setSaving(true)
    try {
      const uploaded = await uploadPending(kit)
      const saved = parseBrandKit(
        await saveExample(uploaded),
        exampleById(kit.id) ?? STARTER_KIT,
      )
      setEdited((e) => ({ ...e, [saved.id]: saved }))
      await switchTo(saved)
      return saved
    } finally {
      setSaving(false)
    }
  }

  /** Admins only: puts an example kit back to the built-in one. */
  const resetExampleKit = async (id: string) => {
    await resetExample(id)
    setEdited((e) => {
      const rest = { ...e }
      delete rest[id]
      return rest
    })
    const builtIn = exampleById(id)
    if (builtIn && getBrand().id === id) await switchTo(builtIn)
  }

  const remove = async (id: string) => {
    await deleteKit(id)
    setKits((list) => list.filter((k) => k.id !== id))
    if (getBrand().id === id) await switchTo(STARTER_KIT)
  }

  return {
    // Saved kits belong to the account, so signed out there are none.
    kits: signedIn ? kits : [],
    examples,
    /** Example kits an admin has changed from the built-in ones. */
    isEdited: (id: string) => id in edited,
    active,
    use: switchTo,
    save,
    remove,
    publishExample,
    resetExample: resetExampleKit,
    saving,
  }
}
