ALTER TABLE "ledger_lines" DROP CONSTRAINT "ledger_lines_member_id_match_id_rule_key";
ALTER TABLE "ledger_lines" DROP CONSTRAINT "ledger_lines_rule_known";
ALTER TABLE "ledger_lines" ADD COLUMN "team_id" uuid;
ALTER TABLE "ledger_lines" ADD CONSTRAINT "ledger_lines_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "ledger_lines_team_id_idx" ON "ledger_lines" USING btree ("team_id");
ALTER TABLE "ledger_lines" ADD CONSTRAINT "ledger_lines_member_id_match_id_rule_team_id_key" UNIQUE NULLS NOT DISTINCT("member_id","match_id","rule","team_id");
ALTER TABLE "ledger_lines" ADD CONSTRAINT "ledger_lines_team_kept" CHECK (("ledger_lines"."rule" in ('exact_match', 'right_round', 'champion', 'third_place')) = ("ledger_lines"."team_id" is not null));
ALTER TABLE "ledger_lines" ADD CONSTRAINT "ledger_lines_rule_known" CHECK ("ledger_lines"."rule" in ('exact_score', 'goal_difference', 'outcome', 'exact_match', 'right_round', 'champion', 'third_place'));