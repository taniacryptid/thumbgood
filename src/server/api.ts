/**
 * Helpers shared by the API routes (src/routes/api.*.ts). Every route runs
 * through `withUser`, so each request is tied to the signed-in Netlify
 * Identity user and every query is scoped to that user's rows.
 */

import { getUser, verifyRequestOrigin } from '@netlify/identity'

export const json = (data: unknown, status = 200) =>
  Response.json(data, { status })

export const fail = (status: number, error: string) => json({ error }, status)

/**
 * Runs `fn` for the signed-in user, or answers 401. Requests that change
 * data must come from this site (CSRF protection for the cookie session).
 */
export async function withUser(
  request: Request,
  fn: (userId: string) => Promise<Response>,
  opts: { admin?: boolean } = {},
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    try {
      verifyRequestOrigin(request)
    } catch {
      return fail(403, 'This request has to come from the app itself.')
    }
  }
  const user = await getUser()
  if (!user) return fail(401, 'Sign in to do that.')
  if (opts.admin && !isAdmin(user))
    return fail(403, 'Only admins can do that.')
  try {
    return await fn(user.id)
  } catch (err) {
    console.error(err)
    return fail(500, 'Something went wrong on our side. Try again.')
  }
}

/** Admins (the `admin` Identity role) manage the example kits. */
export const isAdmin = (user: { roles?: string[] } | null) =>
  !!user?.roles?.includes('admin')

/** Same as withUser, for admins only (403 for everyone else). */
export const withAdmin = (
  request: Request,
  fn: (userId: string) => Promise<Response>,
) => withUser(request, fn, { admin: true })

/** The request's JSON body, or null when it's missing, invalid or too large. */
export async function readJson(
  request: Request,
  maxBytes: number,
): Promise<Record<string, unknown> | null> {
  const text = await request.text()
  if (text.length > maxBytes) return null
  try {
    const v = JSON.parse(text)
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null
  } catch {
    return null
  }
}

/** Where a user's uploads live, as URLs the app can draw. */
export const assetPrefix = (userId: string) => `/api/assets/${userId}/`

/** Uploads the example kits use, readable by everyone. */
export const SHARED_PREFIX = '/api/assets/shared/'

/** Row IDs are UUIDs; anything else can't be one of the user's rows. */
export const isId = (v: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
