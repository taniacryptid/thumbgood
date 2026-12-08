import { createFileRoute } from "@tanstack/react-router";
import { db } from "../../db";
import { exampleKits } from "../../db/schema";
import { EXAMPLE_IDS, type BrandKit } from "@/lib/brand/kit";
import { fail, json, readJson, withAdmin } from "@/server/api";
import { deleteUnusedShared, exampleRow, shareKit } from "@/server/examples";

/**
 * Admins only. PUT { kit }: saves an example kit for everyone. DELETE: puts
 * the example back to the built-in one.
 */
export const Route = createFileRoute("/api/examples/$id")({
  server: {
    handlers: {
      PUT: ({ request, params }) =>
        withAdmin(request, async (userId) => {
          if (!EXAMPLE_IDS.includes(params.id))
            return fail(404, "That isn’t one of the example kits.");
          const body = await readJson(request, 200_000);
          if (!body) return fail(400, "That brand kit couldn’t be read.");
          const kit = await shareKit(body.kit, userId, params.id);
          if (!kit) return fail(400, "Upload the logo and photos first.");
          const [before] = await db
            .select({ data: exampleKits.data })
            .from(exampleKits)
            .where(exampleRow(params.id));
          await db
            .insert(exampleKits)
            .values({ id: params.id, data: kit, updatedBy: userId })
            .onConflictDoUpdate({
              target: exampleKits.id,
              set: { data: kit, updatedBy: userId, updatedAt: new Date() },
            });
          if (before) await deleteUnusedShared(before.data as BrandKit);
          return json({ kit });
        }),
      DELETE: ({ request, params }) =>
        withAdmin(request, async () => {
          const [gone] = await db
            .delete(exampleKits)
            .where(exampleRow(params.id))
            .returning({ data: exampleKits.data });
          if (gone) await deleteUnusedShared(gone.data as BrandKit);
          return json({ ok: true });
        }),
    },
  },
});
