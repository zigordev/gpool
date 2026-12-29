CREATE TABLE "pool_changes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"pool_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"actor_id" uuid,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pool_changes_kind_known" CHECK ("pool_changes"."kind" in ('pool_made'))
);

CREATE TABLE "pool_members" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"pool_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pool_members_pool_id_user_id_key" UNIQUE("pool_id","user_id"),
	CONSTRAINT "pool_members_role_known" CHECK ("pool_members"."role" in ('admin', 'member'))
);

CREATE TABLE "pools" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"short_id" text NOT NULL,
	"name" text NOT NULL,
	"season_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pools_short_id_key" UNIQUE("short_id")
);

ALTER TABLE "pool_changes" ADD CONSTRAINT "pool_changes_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "pool_changes" ADD CONSTRAINT "pool_changes_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "pool_members" ADD CONSTRAINT "pool_members_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "pool_members" ADD CONSTRAINT "pool_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "pools" ADD CONSTRAINT "pools_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE no action ON UPDATE no action;
CREATE INDEX "pool_changes_pool_id_created_at_idx" ON "pool_changes" USING btree ("pool_id","created_at","id");
CREATE INDEX "pool_changes_actor_id_idx" ON "pool_changes" USING btree ("actor_id");
CREATE INDEX "pool_members_user_id_idx" ON "pool_members" USING btree ("user_id");
CREATE INDEX "pools_season_id_idx" ON "pools" USING btree ("season_id");