-- ============================================================================
-- Profiles: stop handing out members' Discord identifiers.
--
-- The "profiles are public" policy lets anyone read every profile row, and the
-- table-wide select grant included discord_id. No screen uses that column, so
-- any visitor holding the public key could list every member's Discord id.
-- This replaces the table-wide grant with a grant on the public columns only.
-- The column stays in the table: the sign-in trigger still fills it and the
-- unique constraint still applies.
--
-- DO NOT RUN THIS WHILE AN OLDER COPY OF THE SITE IS LIVE. Older builds ask
-- for discord_id with every profile; after this file their forum, session and
-- member list fail with "permission denied". Deploy a build whose
-- src/features/forum/supabaseApi.ts no longer requests discord_id first, then
-- run this.
--
-- Run after schema.sql and banners.sql. Safe to run again. Not yet run on any
-- database when it was written.
-- ============================================================================

revoke select on profiles from anon, authenticated;

grant select (id, username, display_name, avatar_url, role, specialties, created_at)
  on profiles to anon, authenticated;

-- banner exists only once banners.sql has been applied.
do $$ begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'banner'
  ) then
    grant select (banner) on profiles to anon, authenticated;
  end if;
end $$;

-- To undo: grant select on profiles to anon, authenticated;
