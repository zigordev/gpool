CREATE TABLE "group_picks" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"member_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"team_ids" uuid[] NOT NULL,
	"wild_card" boolean NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "group_picks_member_id_group_id_key" UNIQUE("member_id","group_id")
);

CREATE TABLE "winner_picks" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"member_id" uuid NOT NULL,
	"match_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "winner_picks_member_id_match_id_key" UNIQUE("member_id","match_id")
);

ALTER TABLE "group_picks" ADD CONSTRAINT "group_picks_member_id_pool_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."pool_members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_picks" ADD CONSTRAINT "group_picks_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "winner_picks" ADD CONSTRAINT "winner_picks_member_id_pool_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."pool_members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "winner_picks" ADD CONSTRAINT "winner_picks_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "winner_picks" ADD CONSTRAINT "winner_picks_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "group_picks_group_id_idx" ON "group_picks" USING btree ("group_id");
CREATE INDEX "winner_picks_match_id_idx" ON "winner_picks" USING btree ("match_id");
CREATE INDEX "winner_picks_team_id_idx" ON "winner_picks" USING btree ("team_id");