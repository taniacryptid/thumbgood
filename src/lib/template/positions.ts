/**
 * Photo positions: copying nudges between sizes of the same shape, and the
 * user's own default positions, saved in this browser.
 */

import { APP } from '@/app.config'
import { FORMATS, ratioOf, type FormatKey } from './formats'
import {
  defaultAdjust,
  defaultTags,
  type DesignState,
  type PhotoAdjust,
  type Speaker,
  type TagOffset,
} from './state'

/** The other sizes with the same shape as `key` (UI card for Square, say). */
export function similarSizes(key: FormatKey, among: FormatKey[]): FormatKey[] {
  return ratioOf(key).formats.filter((k) => k !== key && among.includes(k))
}

const isMoved = (a: PhotoAdjust) => a.x !== 0 || a.y !== 0 || a.scale !== 1

/** Whether any speaker's photo or tag was moved in this size. */
export function hasNudges(s: DesignState, key: FormatKey) {
  return s.speakers.some(
    (sp) =>
      isMoved(sp.adjust[key]) || sp.tag[key].x !== 0 || sp.tag[key].y !== 0,
  )
}

/**
 * Copies every speaker's photo and tag positions from one size to others,
 * scaled to each size's pixels.
 */
export function copyNudges(
  s: DesignState,
  from: FormatKey,
  to: FormatKey[],
): DesignState {
  const a = FORMATS[from]
  return {
    ...s,
    speakers: s.speakers.map((sp) => {
      const adjust = { ...sp.adjust }
      const tag = { ...sp.tag }
      for (const key of to) {
        const b = FORMATS[key]
        const kx = b.w / a.w
        const ky = b.h / a.h
        const src = sp.adjust[from]
        adjust[key] = {
          x: Math.round(src.x * kx),
          y: Math.round(src.y * ky),
          scale: src.scale,
        }
        tag[key] = {
          x: Math.round(sp.tag[from].x * kx),
          y: Math.round(sp.tag[from].y * ky),
        }
      }
      return { ...sp, adjust, tag }
    }),
  }
}

/** One speaker's saved positions, by place in the lineup. */
interface SavedSpot {
  adjust: Record<FormatKey, PhotoAdjust>
  tag: Record<FormatKey, TagOffset>
}

type SavedPositions = Record<string, SavedSpot[]>

const KEY = `${APP.storagePrefix}:positions:v1`

/** Saved positions are kept per headshot style and speaker count. */
const slot = (s: Pick<DesignState, 'headshots' | 'speakers'>) =>
  `${s.headshots}:${s.speakers.length}`

function readAll(): SavedPositions {
  try {
    const raw = localStorage.getItem(KEY)
    const v: unknown = raw ? JSON.parse(raw) : null
    return v && typeof v === 'object' ? (v as SavedPositions) : {}
  } catch {
    return {}
  }
}

function writeAll(all: SavedPositions) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    // Storage can be full or disabled.
  }
}

const finite = (v: unknown, lo: number, hi: number, d: number) =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.max(lo, Math.min(hi, v))
    : d

/** Saved spots, checked, for this style and speaker count, if any. */
export function savedPositions(
  s: Pick<DesignState, 'headshots' | 'speakers'>,
): SavedSpot[] | null {
  const spots = readAll()[slot(s)]
  if (!Array.isArray(spots) || spots.length !== s.speakers.length) return null
  return spots.map((spot) => {
    const adjust = defaultAdjust()
    const tag = defaultTags()
    for (const key of Object.keys(adjust) as FormatKey[]) {
      const a = spot?.adjust?.[key]
      const t = spot?.tag?.[key]
      adjust[key] = {
        x: finite(a?.x, -4000, 4000, 0),
        y: finite(a?.y, -4000, 4000, 0),
        scale: finite(a?.scale, 0.35, 2.5, 1),
      }
      tag[key] = {
        x: finite(t?.x, -4000, 4000, 0),
        y: finite(t?.y, -4000, 4000, 0),
      }
    }
    return { adjust, tag }
  })
}

/** Saves the design's positions as the default for its style and count. */
export function savePositions(s: DesignState) {
  const all = readAll()
  all[slot(s)] = s.speakers.map((sp) => ({ adjust: sp.adjust, tag: sp.tag }))
  writeAll(all)
}

export function clearPositions(s: Pick<DesignState, 'headshots' | 'speakers'>) {
  const all = readAll()
  delete all[slot(s)]
  writeAll(all)
}

/** Applies saved positions, if there are any for this style and count. */
export function withSavedPositions(s: DesignState): DesignState {
  const spots = savedPositions(s)
  if (!spots) return s
  return {
    ...s,
    speakers: s.speakers.map((sp, i): Speaker => ({
      ...sp,
      adjust: spots[i].adjust,
      tag: spots[i].tag,
    })),
  }
}

/** Whether every photo and tag is in its automatic spot, in every size. */
export function allAtDefault(s: DesignState) {
  return s.speakers.every((sp) =>
    (Object.keys(sp.adjust) as FormatKey[]).every(
      (k) => !isMoved(sp.adjust[k]) && sp.tag[k].x === 0 && sp.tag[k].y === 0,
    ),
  )
}
