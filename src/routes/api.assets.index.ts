import { createFileRoute } from '@tanstack/react-router'
import { fail, json, withUser, assetPrefix } from '@/server/api'
import { assets } from '@/server/brands'

const TYPES = ['image/png', 'image/jpeg', 'image/webp']
const MAX_BYTES = 5_000_000

/**
 * POST an image (the raw bytes, with its Content-Type): stores a logo or a
 * person's photo for the user's brand kits and answers with its URL. SVG
 * isn't accepted; the app turns logos into PNGs before uploading.
 */
export const Route = createFileRoute('/api/assets/')({
  server: {
    handlers: {
      POST: ({ request }) =>
        withUser(request, async (userId) => {
          const type = request.headers.get('content-type') ?? ''
          if (!TYPES.includes(type))
            return fail(415, 'Upload a PNG, JPEG or WebP image.')
          const data = await request.arrayBuffer()
          if (data.byteLength > MAX_BYTES)
            return fail(413, 'That image is over 5 MB.')
          const id = crypto.randomUUID()
          await assets().set(`${userId}/${id}`, data, {
            metadata: { type },
          })
          return json({ url: `${assetPrefix(userId)}${id}` }, 201)
        }),
    },
  },
})
