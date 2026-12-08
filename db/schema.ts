import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'

/**
 * Every row belongs to one Netlify Identity user (`owner_id`, the user's
 * ID). Accounts are personal for now; a workspace table can take ownership
 * later without changing the JSON in `data` and `design`.
 */

/** Brand kits: the `data` column is a BrandKit (src/lib/brand/kit.ts). */
export const brandKits = pgTable(
  'brand_kits',
  {
    id: uuid().primaryKey().defaultRandom(),
    ownerId: text('owner_id').notNull(),
    name: text().notNull(),
    data: jsonb().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index('brand_kits_owner_idx').on(t.ownerId)],
)

/**
 * Saved templates: the `design` column is a DesignState (photos are never
 * stored). `preview` is a small JPEG data URL for the library.
 */
export const templates = pgTable(
  'templates',
  {
    id: uuid().primaryKey().defaultRandom(),
    ownerId: text('owner_id').notNull(),
    brandKitId: uuid('brand_kit_id').references(() => brandKits.id, {
      onDelete: 'set null',
    }),
    name: text().notNull(),
    kind: text().notNull(),
    design: jsonb().notNull(),
    preview: text(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index('templates_owner_idx').on(t.ownerId)],
)

/**
 * Admin edits to the built-in example kits, which everyone sees. `id` is an
 * EXAMPLE_IDS entry and `data` a BrandKit that replaces the one in
 * brand.config.ts; with no row, the example is the built-in one.
 */
export const exampleKits = pgTable('example_kits', {
  id: text().primaryKey(),
  data: jsonb().notNull(),
  updatedBy: text('updated_by').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
})
