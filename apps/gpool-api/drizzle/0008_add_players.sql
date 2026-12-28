CREATE TABLE "players" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"team_id" uuid NOT NULL,
	"name" text NOT NULL,
	"position" text NOT NULL,
	"shirt_number" smallint,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "players_team_id_shirt_number_key" UNIQUE("team_id","shirt_number"),
	CONSTRAINT "players_position_known" CHECK ("players"."position" in ('goalkeeper', 'defender', 'midfielder', 'forward'))
);

ALTER TABLE "players" ADD CONSTRAINT "players_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;
CREATE UNIQUE INDEX "players_team_id_name_key" ON "players" USING btree ("team_id",lower("name"));