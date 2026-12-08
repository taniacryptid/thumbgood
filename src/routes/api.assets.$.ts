import { createFileRoute } from '@tanstack/react-router'
import { fail, withUser } from '@/server/api'
import { assets } from '@/server/brands'

async function serve(key: string, cache: string) {
  const blob = await assets().getWithMetadata(key, { type: 'arrayBuffer' })
  if (!blob) return fail(404, 'Not found.')
  return new Response(blob.data, {
    headers: {
      'content-type': String(blob.metadata.type ?? 'image/png'),
      'cache-control': cache,
    },
  })
}

/**
 * GET /api/assets/<user>/<id>: one of the signed-in user's own uploads.
 * GET /api/assets/shared/<id>: an example kit's upload, readable by anyone.
 */
export const Route = createFileRoute('/api/assets/$')({
  server: {
    handlers: {
      GET: ({ request, params }) => {
        const key = params._splat ?? ''
        // Keys never change, so both can be cached for good.
        if (/^shared\/[0-9a-f-]{36}$/i.test(key))
          return serve(key, 'public, max-age=31536000, immutable').catch(
            () => fail(500, 'Something went wrong on our side. Try again.'),
          )
        return withUser(request, async (userId) => {
          if (!key.startsWith(`${userId}/`)) return fail(404, 'Not found.')
          // The files are private to the user.
          return serve(key, 'private, max-age=31536000, immutable')
        })
      },
    },
  },
})
