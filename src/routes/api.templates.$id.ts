import { createFileRoute } from '@tanstack/react-router'
import { db } from '../../db'
import { templates } from '../../db/schema'
import { fail, isId, json, readJson, withUser } from '@/server/api'
import { cleanTemplate, ownTemplate } from '@/server/templates'

/** PUT: saves changes to a template. DELETE: removes it. */
export const Route = createFileRoute('/api/templates/$id')({
  server: {
    handlers: {
      PUT: ({ request, params }) =>
        withUser(request, async (userId) => {
          if (!isId(params.id))
            return fail(404, 'That template no longer exists.')
          const body = await readJson(request, 500_000)
          const input = body && (await cleanTemplate(body, userId))
          if (!input) return fail(400, 'That template couldn’t be read.')
          const [row] = await db
            .update(templates)
            .set({ ...input, updatedAt: new Date() })
            .where(ownTemplate(userId, params.id))
            .returning()
          return row
            ? json({ template: row })
            : fail(404, 'That template no longer exists.')
        }),
      DELETE: ({ request, params }) =>
        withUser(request, async (userId) => {
          if (!isId(params.id))
            return fail(404, 'That template no longer exists.')
          await db.delete(templates).where(ownTemplate(userId, params.id))
          return json({ ok: true })
        }),
    },
  },
})
