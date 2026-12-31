CREATE TABLE "round_locks" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"pool_id" uuid NOT NULL,
	"round_id" uuid NOT NULL,
	"picks_lock" text NOT NULL,
	"picks_lock_at" timestamp (3) with time zone,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "round_locks_pool_id_round_id_key" UNIQUE("pool_id","round_id"),
	CONSTRAINT "round_locks_picks_lock_known" CHECK ("round_locks"."picks_lock" in ('kick_off', 'round_start', 'date')),
	CONSTRAINT "round_locks_picks_lock_whole" CHECK (("round_locks"."picks_lock" = 'date') = ("round_locks"."picks_lock_at" is not null))
);

ALTER TABLE "pool_changes" DROP CONSTRAINT "pool_changes_kind_known";
ALTER TABLE "pool_changes" ADD COLUMN "picks_lock" jsonb;
ALTER TABLE "pools" ADD COLUMN "picks_lock" text DEFAULT 'kick_off' NOT NULL;
ALTER TABLE "pools" ADD COLUMN "picks_lock_at" timestamp (3) with time zone;
ALTER TABLE "round_locks" ADD CONSTRAINT "round_locks_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "round_locks" ADD CONSTRAINT "round_locks_round_id_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."rounds"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "round_locks_round_id_idx" ON "round_locks" USING btree ("round_id");
ALTER TABLE "pool_changes" ADD CONSTRAINT "pool_changes_picks_lock_kept" CHECK (("pool_changes"."kind" = 'lock_changed') = ("pool_changes"."picks_lock" is not null));
ALTER TABLE "pool_changes" ADD CONSTRAINT "pool_changes_kind_known" CHECK ("pool_changes"."kind" in ('pool_made', 'member_joined', 'member_let_in', 'joining_at_once', 'joining_after_approval', 'link_replaced', 'admin_passed_on', 'admin_named', 'admin_revoked', 'admin_stepped_down', 'member_left', 'member_removed', 'rules_changed', 'name_changed', 'limit_changed', 'note_pinned', 'note_removed', 'lock_changed'));
ALTER TABLE "pools" ADD CONSTRAINT "pools_picks_lock_known" CHECK ("pools"."picks_lock" in ('kick_off', 'round_start', 'date'));
ALTER TABLE "pools" ADD CONSTRAINT "pools_picks_lock_whole" CHECK (("pools"."picks_lock" = 'date') = ("pools"."picks_lock_at" is not null));