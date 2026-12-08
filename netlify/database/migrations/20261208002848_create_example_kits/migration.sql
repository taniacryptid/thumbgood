CREATE TABLE "example_kits" (
	"id" text PRIMARY KEY,
	"data" jsonb NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
