-- ============================================================================
-- Profile backgrounds: instructors, moderators and admins pick a ready-made
-- background picture (config/banners.ts) shown behind their name card and on
-- their course pages.
--
-- Run this ONCE on a database that already has supabase/schema.sql applied (it
-- uses profiles and the `role` column). Order: schema.sql, then academy.sql,
-- then this file; it does not depend on xp.sql or academy-applications.sql, so
-- it can go before or after them. It is safe to run again: the column uses
-- "if not exists", the trigger is dropped and recreated, functions use
-- "create or replace".
--
-- Until this file has run the site works as before, just without backgrounds:
-- the browser reads the column in a separate query and treats any error as
-- "no background".
--
-- How it is protected
--   * The existing "members edit own profile" policy lets a member update their
--     own row (it only pins `role`), so it would also let anyone write `banner`
--     directly. The trigger below closes that: any change to `banner` made by a
--     signed-in user is refused unless that user's role is instructor,
--     moderator or admin. Changes with no signed-in user (the SQL editor,
--     service role) pass.
--   * The key is checked twice: a CHECK on the column (lowercase letters,
--     digits and dashes, at most 40) and set_banner() against that pattern.
--     The list of known pictures lives in the site, not here, so adding a
--     picture needs no SQL change.
--   * set_banner(p_key) is security definer and changes only the caller's own
--     row. null clears the background. anon cannot execute it.
--
-- Errors are plain messages the browser maps to a failure: 'sign-in',
-- 'forbidden', 'invalid'.
-- ============================================================================

alter table profiles add column if not exists banner text
  check (banner is null or banner ~ '^[a-z0-9-]{1,40}$');

-- Refuses a banner change from anyone who may not have one (direct updates included).
create or replace function protect_banner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.banner is distinct from old.banner
     and auth.uid() is not null
     and not exists (
       select 1 from profiles
       where id = auth.uid() and role in ('instructor', 'moderator', 'admin')
     ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_banner on profiles;
create trigger profiles_protect_banner
  before update of banner on profiles
  for each row execute function protect_banner();

-- Sets (or with null clears) the caller's own background.
create or replace function set_banner(p_key text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'sign-in' using errcode = '42501';
  end if;
  if not exists (
    select 1 from profiles
    where id = auth.uid() and role in ('instructor', 'moderator', 'admin')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_key is not null and p_key !~ '^[a-z0-9-]{1,40}$' then
    raise exception 'invalid' using errcode = 'P0001';
  end if;
  update profiles set banner = p_key where id = auth.uid();
end;
$$;

revoke all on function set_banner(text) from public, anon;
grant execute on function set_banner(text) to authenticated;

revoke all on function protect_banner() from public, anon, authenticated;
