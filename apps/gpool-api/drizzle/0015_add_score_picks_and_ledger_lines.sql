CREATE TABLE "ledger_lines" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"member_id" uuid NOT NULL,
	"match_id" uuid NOT NULL,
	"rule" text NOT NULL,
	"points" smallint NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ledger_lines_member_id_match_id_rule_key" UNIQUE("member_id","match_id","rule"),
	CONSTRAINT "ledger_lines_rule_known" CHECK ("ledger_lines"."rule" in ('exact_score', 'goal_difference', 'outcome')),
	CONSTRAINT "ledger_lines_points_given" CHECK ("ledger_lines"."points" <> 0)
);

CREATE TABLE "score_picks" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"member_id" uuid NOT NULL,
	"match_id" uuid NOT NULL,
	"home_goals" smallint NOT NULL,
	"away_goals" smallint NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "score_picks_member_id_match_id_key" UNIQUE("member_id","match_id"),
	CONSTRAINT "score_picks_goals_counted" CHECK (least("score_picks"."home_goals", "score_picks"."away_goals") >= 0)
);

ALTER TABLE "ledger_lines" ADD CONSTRAINT "ledger_lines_member_id_pool_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."pool_members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "ledger_lines" ADD CONSTRAINT "ledger_lines_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "score_picks" ADD CONSTRAINT "score_picks_member_id_pool_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."pool_members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "score_picks" ADD CONSTRAINT "score_picks_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "ledger_lines_match_id_idx" ON "ledger_lines" USING btree ("match_id");
CREATE INDEX "score_picks_match_id_idx" ON "score_picks" USING btree ("match_id");