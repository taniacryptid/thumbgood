/** Saving templates: a name, the design JSON and a small preview image. */

import { and, eq } from 'drizzle-orm'
import { db } from '../../db'
import { brandKits, templates } from '../../db/schema'

export const MAX_TEMPLATES = 200

const KINDS = ['event', 'showcase', 'cover', 'thumbnail']

export interface TemplateInput {
  name: string
  kind: string
  design: Record<string, unknown>
  preview: string | null
  brandKitId: string | null
}

/**
 * A template as saved. The design itself is validated by parseDesign when
 * it's opened in the app, like any saved design; here it only has to be an
 * object of a sensible size.
 */
export async function cleanTemplate(
  body: Record<string, unknown>,
  userId: string,
): Promise<TemplateInput | null> {
  const design = body.design
  if (!design || typeof design !== 'object' || Array.isArray(design))
    return null
  const kind = (design as Record<string, unknown>).kind
  const name =
    typeof body.name === 'string' ? body.name.trim().slice(0, 80) : ''
  const preview =
    typeof body.preview === 'string' &&
    body.preview.startsWith('data:image/jpeg;base64,') &&
    body.preview.length < 200_000
      ? body.preview
      : null
  let brandKitId = typeof body.brandKitId === 'string' ? body.brandKitId : null
  if (brandKitId && /^[0-9a-f-]{36}$/i.test(brandKitId)) {
    // Only link to the user's own kits.
    const [kit] = await db
      .select({ id: brandKits.id })
      .from(brandKits)
      .where(and(eq(brandKits.ownerId, userId), eq(brandKits.id, brandKitId)))
      .catch(() => [])
    brandKitId = kit?.id ?? null
  } else brandKitId = null
  return {
    name: name || 'Untitled template',
    kind: typeof kind === 'string' && KINDS.includes(kind) ? kind : 'event',
    design: design as Record<string, unknown>,
    preview,
    brandKitId,
  }
}

export const ownTemplate = (userId: string, id: string) =>
  and(eq(templates.ownerId, userId), eq(templates.id, id))
