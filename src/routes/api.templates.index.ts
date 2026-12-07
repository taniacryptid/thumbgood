import { createFileRoute } from '@tanstack/react-router'
import { count, desc, eq } from 'drizzle-orm'
import { db } from '../../db'
import { templates } from '../../db/schema'
import { fail, json, readJson, withUser } from '@/server/api'
import { MAX_TEMPLATES, cleanTemplate } from '@/server/templates'

/** GET: the user's templates, newest first. POST: saves a new one. */
export const Route = createFileRoute('/api/templates/')({
  server: {
    handlers: {
      GET: ({ request }) =>
        withUser(request, async (userId) => {
          const rows = await db
            .select()
            .from(templates)
            .where(eq(templates.ownerId, userId))
            .orderBy(desc(templates.updatedAt))
          return json({ templates: rows })
        }),
      POST: ({ request }) =>
        withUser(request, async (userId) => {
          const body = await readJson(request, 500_000)
          const input = body && (await cleanTemplate(body, userId))
          if (!input) return fail(400, 'That template couldn’t be read.')
          const [{ n }] = await db
            .select({ n: count() })
            .from(templates)
            .where(eq(templates.ownerId, userId))
          if (n >= MAX_TEMPLATES)
            return fail(409, `You can keep up to ${MAX_TEMPLATES} templates.`)
          const [row] = await db
            .insert(templates)
            .values({ ...input, ownerId: userId })
            .returning()
          return json({ template: row }, 201)
        }),
    },
  },
})
