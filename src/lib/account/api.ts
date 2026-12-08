/**
 * The app's API (src/routes/api.*.ts), from the browser. Requests carry the
 * Netlify Identity session cookie, so they only work when signed in.
 */

import type { BrandKit } from '@/lib/brand/kit'
import type { DesignState } from '@/lib/template/state'

export interface SavedTemplate {
  id: string
  name: string
  kind: string
  design: unknown
  preview: string | null
  brandKitId: string | null
  updatedAt: string
}

async function call<T>(
  method: string,
  url: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers:
      body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : 'The request failed. Check your connection and try again.',
    )
  }
  return data as T
}

export const listKits = () =>
  call<{ kits: BrandKit[] }>('GET', '/api/brands').then((r) => r.kits)

export const createKit = (kit: BrandKit) =>
  call<{ kit: BrandKit }>('POST', '/api/brands', { kit }).then((r) => r.kit)

export const updateKit = (kit: BrandKit) =>
  call<{ kit: BrandKit }>('PUT', `/api/brands/${kit.id}`, { kit }).then(
    (r) => r.kit,
  )

export const deleteKit = (id: string) =>
  call<unknown>('DELETE', `/api/brands/${id}`)

export const listTemplates = () =>
  call<{ templates: SavedTemplate[] }>('GET', '/api/templates').then(
    (r) => r.templates,
  )

export interface TemplateBody {
  name: string
  design: DesignState
  preview: string | null
  brandKitId: string | null
}

export const createTemplate = (t: TemplateBody) =>
  call<{ template: SavedTemplate }>('POST', '/api/templates', t).then(
    (r) => r.template,
  )

export const updateTemplate = (id: string, t: TemplateBody) =>
  call<{ template: SavedTemplate }>('PUT', `/api/templates/${id}`, t).then(
    (r) => r.template,
  )

export const deleteTemplate = (id: string) =>
  call<unknown>('DELETE', `/api/templates/${id}`)

/** Uploads an image and returns the URL to draw it from. */
async function uploadImage(blob: Blob) {
  const res = await fetch('/api/assets', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': blob.type },
    body: blob,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error ?? 'An image failed to upload.')
  return data.url as string
}

/**
 * Uploads the images a kit holds in memory (logos and people added while
 * editing, as data URLs), returning the kit with their URLs instead.
 */
export async function uploadPending(kit: BrandKit): Promise<BrandKit> {
  const urls = new Map<string, Promise<string>>()
  const up = (src: string | undefined) => {
    if (!src?.startsWith('data:')) return Promise.resolve(src)
    let p = urls.get(src)
    if (!p) {
      p = fetch(src)
        .then((r) => r.blob())
        .then(uploadImage)
      urls.set(src, p)
    }
    return p
  }
  const art = async (a: BrandKit['logo']['mark']) =>
    a.image ? { ...a, image: await up(a.image) } : a
  const [mark, full, wordmark, people] = await Promise.all([
    art(kit.logo.mark),
    art(kit.logo.full),
    art(kit.logo.wordmark),
    Promise.all(
      kit.people.map(async (p) => ({ ...p, photo: (await up(p.photo))! })),
    ),
  ])
  return { ...kit, logo: { mark, full, wordmark }, people }
}

/** The example kits admins have edited (anyone can read them). */
export const listExamples = () =>
  call<{ kits: BrandKit[] }>('GET', '/api/examples').then((r) => r.kits)

/** Admins only: saves an example kit for everyone. */
export const saveExample = (kit: BrandKit) =>
  call<{ kit: BrandKit }>('PUT', `/api/examples/${kit.id}`, { kit }).then(
    (r) => r.kit,
  )

/** Admins only: puts an example kit back to the built-in one. */
export const resetExample = (id: string) =>
  call<unknown>('DELETE', `/api/examples/${id}`)
