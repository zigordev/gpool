CREATE TABLE "matches" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"round_id" uuid NOT NULL,
	"home_team_id" uuid,
	"away_team_id" uuid,
	"kick_off" timestamp (3) with time zone NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "matches_teams_differ" CHECK ("matches"."home_team_id" <> "matches"."away_team_id")
);

CREATE TABLE "results" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"match_id" uuid NOT NULL,
	"home_goals" smallint NOT NULL,
	"away_goals" smallint NOT NULL,
	"home_goals_after_extra_time" smallint,
	"away_goals_after_extra_time" smallint,
	"home_shoot_out" smallint,
	"away_shoot_out" smallint,
	"best_player_id" uuid,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "results_match_id_key" UNIQUE("match_id"),
	CONSTRAINT "results_goals_counted" CHECK (least("results"."home_goals", "results"."away_goals", "results"."home_goals_after_extra_time", "results"."away_goals_after_extra_time", "results"."home_shoot_out", "results"."away_shoot_out") >= 0),
	CONSTRAINT "results_extra_time_whole" CHECK (num_nulls("results"."home_goals_after_extra_time", "results"."away_goals_after_extra_time") in (0, 2)),
	CONSTRAINT "results_shoot_out_whole" CHECK (num_nulls("results"."home_shoot_out", "results"."away_shoot_out") in (0, 2)),
	CONSTRAINT "results_shoot_out_decided" CHECK ("results"."home_shoot_out" <> "results"."away_shoot_out")
);

ALTER TABLE "matches" ADD CONSTRAINT "matches_round_id_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."rounds"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "matches" ADD CONSTRAINT "matches_home_team_id_teams_id_fk" FOREIGN KEY ("home_team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "matches" ADD CONSTRAINT "matches_away_team_id_teams_id_fk" FOREIGN KEY ("away_team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "results" ADD CONSTRAINT "results_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "results" ADD CONSTRAINT "results_best_player_id_players_id_fk" FOREIGN KEY ("best_player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
CREATE INDEX "matches_round_id_idx" ON "matches" USING btree ("round_id");
CREATE INDEX "matches_home_team_id_idx" ON "matches" USING btree ("home_team_id");
CREATE INDEX "matches_away_team_id_idx" ON "matches" USING btree ("away_team_id");
CREATE INDEX "results_best_player_id_idx" ON "results" USING btree ("best_player_id");