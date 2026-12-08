/** Saving brand kits: validation and cleaning up uploads a kit stopped using. */

import { getStore } from '@netlify/blobs'
import { and, eq } from 'drizzle-orm'
import { STARTER_KIT } from '@/brand.config'
import { assetUrls, parseBrandKit, type BrandKit } from '@/lib/brand/kit'
import { db } from '../../db'
import { brandKits } from '../../db/schema'
import { SHARED_PREFIX, assetPrefix } from './api'

export const MAX_KITS = 20

export const assets = () => getStore({ name: 'assets', consistency: 'strong' })

/**
 * A kit as saved: validated, and only pointing at this user's uploads, the
 * example kits' shared uploads or the site's own files (uploads go to
 * /api/assets first, never inline).
 */
export function cleanKit(raw: unknown, userId: string, id: string) {
  const kit = parseBrandKit(raw, STARTER_KIT)
  const mine = assetPrefix(userId)
  const ok = assetUrls(kit).every(
    (u) =>
      u.startsWith(mine) ||
      u.startsWith(SHARED_PREFIX) ||
      (!u.startsWith('/api/') && !u.startsWith('data:')),
  )
  return ok ? { ...kit, id } : null
}

const keyOf = (url: string, userId: string) =>
  url.startsWith(assetPrefix(userId)) ? url.slice('/api/assets/'.length) : null

/** Deletes uploads in `before` that none of the user's kits use any more. */
export async function deleteUnused(userId: string, before: BrandKit) {
  const rows = await db
    .select({ data: brandKits.data })
    .from(brandKits)
    .where(eq(brandKits.ownerId, userId))
  const used = new Set(rows.flatMap((r) => assetUrls(r.data as BrandKit)))
  const store = assets()
  await Promise.all(
    assetUrls(before)
      .filter((u) => !used.has(u))
      .map((u) => keyOf(u, userId))
      .filter((k): k is string => !!k)
      .map((k) => store.delete(k)),
  )
}

export const ownKit = (userId: string, id: string) =>
  and(eq(brandKits.ownerId, userId), eq(brandKits.id, id))
