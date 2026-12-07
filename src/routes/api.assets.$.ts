import { createFileRoute } from '@tanstack/react-router'
import { fail, withUser } from '@/server/api'
import { assets } from '@/server/brands'

/** GET /api/assets/<user>/<id>: one of the signed-in user's own uploads. */
export const Route = createFileRoute('/api/assets/$')({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        withUser(request, async (userId) => {
          const key = params._splat ?? ''
          if (!key.startsWith(`${userId}/`)) return fail(404, 'Not found.')
          const blob = await assets().getWithMetadata(key, {
            type: 'arrayBuffer',
          })
          if (!blob) return fail(404, 'Not found.')
          return new Response(blob.data, {
            headers: {
              'content-type': String(blob.metadata.type ?? 'image/png'),
              // Keys never change, but the files are private to the user.
              'cache-control': 'private, max-age=31536000, immutable',
            },
          })
        }),
    },
  },
})
