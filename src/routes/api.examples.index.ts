import { createFileRoute } from "@tanstack/react-router";
import { db } from "../../db";
import { exampleKits } from "../../db/schema";
import { fail } from "@/server/api";

/**
 * GET: the example kits admins have edited (anyone can read them; examples
 * without a row are the built-in ones in brand.config.ts).
 */
export const Route = createFileRoute("/api/examples/")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const rows = await db.select().from(exampleKits);
          return Response.json(
            { kits: rows.map((r) => ({ ...(r.data as object), id: r.id })) },
            { headers: { "cache-control": "no-cache" } },
          );
        } catch (err) {
          console.error(err);
          return fail(500, "The example kits couldn’t be loaded.");
        }
      },
    },
  },
});
