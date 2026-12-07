import { createFileRoute } from '@tanstack/react-router'
import { count, desc, eq } from 'drizzle-orm'
import { db } from '../../db'
import { brandKits } from '../../db/schema'
import { fail, json, readJson, withUser } from '@/server/api'
import { MAX_KITS, cleanKit } from '@/server/brands'

/** GET: the user's brand kits. POST { kit }: saves a new kit. */
export const Route = createFileRoute('/api/brands/')({
  server: {
    handlers: {
      GET: ({ request }) =>
        withUser(request, async (userId) => {
          const rows = await db
            .select()
            .from(brandKits)
            .where(eq(brandKits.ownerId, userId))
            .orderBy(desc(brandKits.updatedAt))
          return json({
            kits: rows.map((r) => ({ ...(r.data as object), id: r.id })),
          })
        }),
      POST: ({ request }) =>
        withUser(request, async (userId) => {
          const body = await readJson(request, 200_000)
          if (!body) return fail(400, 'That brand kit couldn’t be read.')
          const [{ n }] = await db
            .select({ n: count() })
            .from(brandKits)
            .where(eq(brandKits.ownerId, userId))
          if (n >= MAX_KITS)
            return fail(409, `You can keep up to ${MAX_KITS} brand kits.`)
          const id = crypto.randomUUID()
          const kit = cleanKit(body.kit, userId, id)
          if (!kit) return fail(400, 'Upload the logo and photos first.')
          await db
            .insert(brandKits)
            .values({ id, ownerId: userId, name: kit.name, data: kit })
          return json({ kit }, 201)
        }),
    },
  },
})
