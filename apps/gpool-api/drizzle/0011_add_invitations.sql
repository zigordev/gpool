CREATE TABLE "email_settings" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"user_id" uuid NOT NULL,
	"language" text NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "email_settings_user_id_key" UNIQUE("user_id"),
	CONSTRAINT "email_settings_language_known" CHECK ("email_settings"."language" in ('en', 'es'))
);

CREATE TABLE "pool_requests" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"pool_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pool_requests_pool_id_user_id_key" UNIQUE("pool_id","user_id")
);

ALTER TABLE "pool_changes" DROP CONSTRAINT "pool_changes_kind_known";
ALTER TABLE "pool_changes" ADD COLUMN "subject_id" uuid;
ALTER TABLE "pools" ADD COLUMN "invite_code" text DEFAULT replace(gen_random_uuid()::text, '-', '') NOT NULL;
ALTER TABLE "pools" ADD COLUMN "joining" text DEFAULT 'at_once' NOT NULL;
ALTER TABLE "email_settings" ADD CONSTRAINT "email_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "pool_requests" ADD CONSTRAINT "pool_requests_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "pool_requests" ADD CONSTRAINT "pool_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "pool_requests_user_id_idx" ON "pool_requests" USING btree ("user_id");
ALTER TABLE "pool_changes" ADD CONSTRAINT "pool_changes_subject_id_users_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
CREATE INDEX "pool_changes_subject_id_idx" ON "pool_changes" USING btree ("subject_id");
ALTER TABLE "pools" ADD CONSTRAINT "pools_invite_code_key" UNIQUE("invite_code");
ALTER TABLE "pool_changes" ADD CONSTRAINT "pool_changes_kind_known" CHECK ("pool_changes"."kind" in ('pool_made', 'member_joined', 'member_let_in', 'joining_at_once', 'joining_after_approval', 'link_replaced', 'admin_passed_on'));
ALTER TABLE "pools" ADD CONSTRAINT "pools_joining_known" CHECK ("pools"."joining" in ('at_once', 'after_approval'));