ALTER TABLE "pool_members" DROP CONSTRAINT "pool_members_user_id_users_id_fk";

ALTER TABLE "pool_members" ADD CONSTRAINT "pool_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;