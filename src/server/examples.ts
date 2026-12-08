/**
 * Admin edits to the example kits. An edited example replaces the built-in
 * one for everyone, so its uploads are copied from the admin's own (private)
 * uploads to `shared/`, which anyone can read.
 */

import { eq } from "drizzle-orm";
import { assetUrls, type BrandKit } from "@/lib/brand/kit";
import { db } from "../../db";
import { exampleKits } from "../../db/schema";
import { SHARED_PREFIX, assetPrefix } from "./api";
import { assets, cleanKit } from "./brands";

/** The kit with every asset URL passed through `fn`. */
async function mapUrls(
  kit: BrandKit,
  fn: (url: string) => Promise<string>,
): Promise<BrandKit> {
  const art = async (a: BrandKit["logo"]["mark"]) =>
    a.image ? { ...a, image: await fn(a.image) } : a;
  const [mark, full, wordmark, people] = await Promise.all([
    art(kit.logo.mark),
    art(kit.logo.full),
    art(kit.logo.wordmark),
    Promise.all(
      kit.people.map(async (p) => ({ ...p, photo: await fn(p.photo) })),
    ),
  ]);
  return { ...kit, logo: { mark, full, wordmark }, people };
}

/**
 * The example kit as everyone will see it, or null when it points at
 * uploads that aren't the admin's or shared.
 */
export async function shareKit(raw: unknown, userId: string, id: string) {
  const kit = cleanKit(raw, userId, id);
  if (!kit) return null;
  const mine = assetPrefix(userId);
  const store = assets();
  return mapUrls(kit, async (url) => {
    if (!url.startsWith(mine)) return url;
    const blob = await store.getWithMetadata(url.slice("/api/assets/".length), {
      type: "arrayBuffer",
    });
    if (!blob) return url;
    const key = crypto.randomUUID();
    await store.set(`shared/${key}`, blob.data, { metadata: blob.metadata });
    return `${SHARED_PREFIX}${key}`;
  });
}

/** Deletes shared uploads in `before` that no example kit uses any more. */
export async function deleteUnusedShared(before: BrandKit) {
  const rows = await db.select({ data: exampleKits.data }).from(exampleKits);
  const used = new Set(rows.flatMap((r) => assetUrls(r.data as BrandKit)));
  const store = assets();
  await Promise.all(
    assetUrls(before)
      .filter((u) => u.startsWith(SHARED_PREFIX) && !used.has(u))
      .map((u) => store.delete(u.slice("/api/assets/".length))),
  );
}

export const exampleRow = (id: string) => eq(exampleKits.id, id);
