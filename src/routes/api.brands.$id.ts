import { createFileRoute } from '@tanstack/react-router'
import { db } from '../../db'
import { brandKits } from '../../db/schema'
import type { BrandKit } from '@/lib/brand/kit'
import { fail, isId, json, readJson, withUser } from '@/server/api'
import { cleanKit, deleteUnused, ownKit } from '@/server/brands'

/** PUT { kit }: saves changes. DELETE: removes the kit and its uploads. */
export const Route = createFileRoute('/api/brands/$id')({
  server: {
    handlers: {
      PUT: ({ request, params }) =>
        withUser(request, async (userId) => {
          if (!isId(params.id))
            return fail(404, 'That brand kit no longer exists.')
          const body = await readJson(request, 200_000)
          if (!body) return fail(400, 'That brand kit couldn’t be read.')
          const kit = cleanKit(body.kit, userId, params.id)
          if (!kit) return fail(400, 'Upload the logo and photos first.')
          const [before] = await db
            .select({ data: brandKits.data })
            .from(brandKits)
            .where(ownKit(userId, params.id))
          if (!before) return fail(404, 'That brand kit no longer exists.')
          await db
            .update(brandKits)
            .set({ name: kit.name, data: kit, updatedAt: new Date() })
            .where(ownKit(userId, params.id))
          await deleteUnused(userId, before.data as BrandKit)
          return json({ kit })
        }),
      DELETE: ({ request, params }) =>
        withUser(request, async (userId) => {
          if (!isId(params.id))
            return fail(404, 'That brand kit no longer exists.')
          const [gone] = await db
            .delete(brandKits)
            .where(ownKit(userId, params.id))
            .returning({ data: brandKits.data })
          if (gone) await deleteUnused(userId, gone.data as BrandKit)
          return json({ ok: true })
        }),
    },
  },
})
