CREATE TABLE "brand_kits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"owner_id" text NOT NULL,
	"name" text NOT NULL,
	"data" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"owner_id" text NOT NULL,
	"brand_kit_id" uuid,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"design" jsonb NOT NULL,
	"preview" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "brand_kits_owner_idx" ON "brand_kits" ("owner_id");--> statement-breakpoint
CREATE INDEX "templates_owner_idx" ON "templates" ("owner_id");--> statement-breakpoint
ALTER TABLE "templates" ADD CONSTRAINT "templates_brand_kit_id_brand_kits_id_fkey" FOREIGN KEY ("brand_kit_id") REFERENCES "brand_kits"("id") ON DELETE SET NULL;