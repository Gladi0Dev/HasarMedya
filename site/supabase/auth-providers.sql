-- ============================================================================
-- Sign-in providers: Google and e-mail link, next to Discord.
--
-- What this does
--   Replaces handle_new_user(), the trigger function that creates a forum
--   profile when someone signs up, so it also works for Google and e-mail
--   accounts. For Discord (and any provider it does not know) the behaviour is
--   exactly the one in schema.sql: same name rules, same fallback crew_<8>.
--   Google and e-mail names go through username_slug() first.
--
--     provider  username                         display_name        avatar_url          discord_id
--     discord   as before (user_name, ...)       as before           as before           provider_id
--     google    full_name, else name             full_name / name    avatar_url/picture  null
--     email     crew_<8> (never from the address) null               null                null
--
--   Names are cleaned to fit profiles.username (2-32 characters, letters,
--   digits, _ . -): Turkish letters are simplified (ç→c, ğ→g, ı→i, ö→o, ş→s,
--   ü→u), other accents are stripped, spaces become "_", anything else is
--   dropped. A name that is empty afterwards becomes crew_<8>; a name that is
--   taken gets a number (name2, name3, ... name99), then crew_<8>.
--
--   The e-mail address is NOT copied into profiles. It stays in Supabase Auth
--   (auth.users), which is not readable through the public API. The part before
--   "@" is not used for the username either, because it is often a real name.
--
--   handle_user_updated() (schema.sql) is left as it is: it only copies
--   display name and avatar when the provider sends them, so e-mail accounts
--   keep a null display name and Google accounts follow their Google name.
--
-- Run order
--   After schema.sql (it replaces a function defined there). Safe to run again.
--   Not yet run on any database when it was written, and the SQL was not run
--   in a database engine at all: username_slug() uses normalize() (PostgreSQL
--   13 or newer, UTF8 database).
--
-- What you do in the Supabase dashboard (nothing below is done by this file)
--   Authentication -> Providers -> Google
--     1. In Google Cloud Console create an OAuth client (type: Web application).
--     2. Authorized redirect URI: https://<your-project>.supabase.co/auth/v1/callback
--     3. Paste the client ID and client secret into the Google provider in
--        Supabase and switch it on. Never put the secret in the site or in git.
--   Authentication -> Providers -> Email
--     Switch on "Enable Email provider" and "Confirm email". Leave password
--     sign-in alone: the site only uses one-time links. Turn on "Secure email
--     change" and keep the default e-mail rate limit.
--   Authentication -> URL Configuration
--     Site URL: the live address of the site.
--     Redirect URLs: add the live address and, for local work,
--       http://localhost:5174
--       http://localhost:5175
--       http://localhost:5184
--       http://localhost:5185
--   The e-mail template ("Magic Link") may be edited, but keep {{ .ConfirmationURL }}.
-- ============================================================================

-- Turns free text into something that fits profiles.username, or '' if nothing is left.
create or replace function username_slug(raw text) returns text
language plpgsql immutable set search_path = public as $$
declare
  s text := coalesce(raw, '');
begin
  s := translate(s, 'çğıöşüÇĞİÖŞÜâîûÂÎÛ', 'cgiosuCGIOSUaiuAIU');
  -- Decompose the remaining accents (é -> e + accent mark) and drop the marks.
  s := regexp_replace(normalize(s, NFD), '[̀-ͯ]', '', 'g');
  s := regexp_replace(s, '\s+', '_', 'g');
  s := regexp_replace(s, '[^A-Za-z0-9_.-]', '', 'g');
  return left(s, 32);
end;
$$;

-- Only the trigger below needs it; nobody calls it through the API.
revoke execute on function username_slug(text) from public;
do $$ begin
  revoke execute on function username_slug(text) from anon;
  revoke execute on function username_slug(text) from authenticated;
exception when undefined_object then null;
end $$;

-- Creates a profile on sign-up (Discord, Google or e-mail link).
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  provider text := new.raw_app_meta_data ->> 'provider';
  wanted text;
  shown text;
  avatar text;
  chosen text;
  base text;
  n int := 1;
begin
  if provider in ('google', 'email') then
    -- Google and e-mail: clean the name, add a number when it is taken.
    if provider = 'google' then
      wanted := coalesce(nullif(meta ->> 'full_name', ''), nullif(meta ->> 'name', ''));
      shown := wanted;
      avatar := coalesce(meta ->> 'avatar_url', meta ->> 'picture');
    else
      -- E-mail: no name is taken from the address. "ilke.gokmen@..." would
      -- otherwise become a public username; the member gets crew_<8> instead.
      wanted := null;
    end if;

    base := username_slug(wanted);
    if char_length(base) between 2 and 32 then
      chosen := base;
      while exists (select 1 from profiles where lower(username) = lower(chosen)) loop
        n := n + 1;
        exit when n > 99;
        chosen := left(base, 32 - char_length(n::text)) || n::text;
      end loop;
      if n > 99 then
        chosen := null;
      end if;
    end if;
    if chosen is null then
      chosen := 'crew_' || substr(replace(new.id::text, '-', ''), 1, 8);
    end if;
  else
    -- Discord (and anything unknown): unchanged from schema.sql.
    -- Discord via Supabase sends: full_name = Discord username,
    -- custom_claims.global_name = display name, avatar_url, provider_id = Discord ID.
    wanted := coalesce(
      meta ->> 'user_name',
      meta ->> 'preferred_username',
      meta ->> 'full_name',
      nullif(split_part(meta ->> 'name', '#', 1), '')
    );
    shown := coalesce(nullif(meta -> 'custom_claims' ->> 'global_name', ''), meta ->> 'full_name', wanted);
    avatar := meta ->> 'avatar_url';

    if wanted is not null
       and char_length(wanted) between 2 and 32
       and wanted ~ '^[[:alnum:]_.-]+$'
       and not exists (select 1 from profiles where lower(username) = lower(wanted)) then
      chosen := wanted;
    else
      chosen := 'crew_' || substr(replace(new.id::text, '-', ''), 1, 8);
    end if;
  end if;

  insert into profiles (id, username, display_name, avatar_url, discord_id)
  values (
    new.id,
    chosen,
    left(shown, 64),
    case when avatar ~ '^https://' then avatar end,
    case when provider = 'discord' then meta ->> 'provider_id' end
  );
  return new;
end;
$$;

-- The trigger itself already exists (schema.sql) and keeps pointing at the
-- function by name; recreated here only so this file also works on its own.
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();
