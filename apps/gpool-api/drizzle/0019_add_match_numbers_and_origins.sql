ALTER TABLE "matches" ADD COLUMN "number" smallint;
ALTER TABLE "matches" ADD COLUMN "home_origin" text;
ALTER TABLE "matches" ADD COLUMN "away_origin" text;
ALTER TABLE "matches" ADD CONSTRAINT "matches_number_possible" CHECK ("matches"."number" between 1 and 999);
ALTER TABLE "matches" ADD CONSTRAINT "matches_home_origin_known" CHECK ("matches"."home_origin" ~ '^([1-9][A-Z]{1,26}|[WL][1-9][0-9]{0,2})$');
ALTER TABLE "matches" ADD CONSTRAINT "matches_away_origin_known" CHECK ("matches"."away_origin" ~ '^([1-9][A-Z]{1,26}|[WL][1-9][0-9]{0,2})$');