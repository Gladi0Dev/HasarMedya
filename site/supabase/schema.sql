-- Hasar Academy — Supabase schema
-- ------------------------------------------------------------
-- Run in the Supabase SQL editor (Dashboard → SQL Editor → New query →
-- paste this whole file → Run). Running it again is safe: it only adds what
-- is missing and refreshes functions and rules.
--
-- Security model: every permission lives in the database (Row Level Security).
-- The browser's publishable key is public; these rules decide what it can do.
--
-- Sign-in: Discord, through Supabase Auth (Authentication → Providers →
-- Discord). A new account gets a forum profile automatically.
--
-- Data kept about a member (data minimisation): Discord user ID, username,
-- display name and avatar URL in `profiles`. Supabase Auth also stores the
-- e-mail address Discord shares; it is never exposed through the API.
-- No passwords are stored anywhere.

-- Keep the output to real problems (re-runs otherwise print "already exists" notices).
set client_min_messages = warning;

-- ---------- Roles ----------

do $$ begin
  create type role as enum ('member', 'instructor', 'moderator', 'admin');
exception when duplicate_object then null;
end $$;

-- ---------- Profiles ----------

create table if not exists profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique
    check (char_length(username) between 2 and 32 and username ~ '^[[:alnum:]_.-]+$'),
  display_name text check (char_length(display_name) <= 64),
  avatar_url text check (avatar_url ~ '^https://'),
  discord_id text unique,
  role role not null default 'member',
  specialties text[] not null default '{}',
  created_at timestamptz not null default now()
);

create unique index if not exists profiles_username_lower on profiles (lower(username));

-- Creates a profile on sign-up.
-- Discord via Supabase sends: full_name = Discord username,
-- custom_claims.global_name = display name, avatar_url, provider_id = Discord ID.
-- A name that is missing, invalid or taken becomes crew_<8 chars>.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  wanted text := coalesce(
    meta ->> 'user_name',
    meta ->> 'preferred_username',
    meta ->> 'full_name',
    nullif(split_part(meta ->> 'name', '#', 1), '')
  );
  shown text := coalesce(nullif(meta -> 'custom_claims' ->> 'global_name', ''), meta ->> 'full_name', wanted);
  chosen text;
begin
  if wanted is not null
     and char_length(wanted) between 2 and 32
     and wanted ~ '^[[:alnum:]_.-]+$'
     and not exists (select 1 from profiles where lower(username) = lower(wanted)) then
    chosen := wanted;
  else
    chosen := 'crew_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  insert into profiles (id, username, display_name, avatar_url, discord_id)
  values (
    new.id,
    chosen,
    left(shown, 64),
    case when meta ->> 'avatar_url' ~ '^https://' then meta ->> 'avatar_url' end,
    case when new.raw_app_meta_data ->> 'provider' = 'discord' then meta ->> 'provider_id' end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- Keeps display name and avatar in step with Discord on later sign-ins.
create or replace function handle_user_updated() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  update profiles set
    display_name = coalesce(left(coalesce(nullif(meta -> 'custom_claims' ->> 'global_name', ''), meta ->> 'full_name'), 64), display_name),
    avatar_url = case
      when not (meta ? 'avatar_url') then avatar_url
      when meta ->> 'avatar_url' ~ '^https://' then meta ->> 'avatar_url'
      else null
    end
  where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of raw_user_meta_data on auth.users
  for each row execute function handle_user_updated();

-- Helpers: is the signed-in member a moderator / admin?
create or replace function is_moderator() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('moderator', 'admin'));
$$;

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- The last admin can't stop being admin (or the station would lock itself out).
create or replace function protect_last_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'admin' and new.role <> 'admin'
     and (select count(*) from profiles where role = 'admin') = 1 then
    raise exception 'last-admin' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_last_admin on profiles;
create trigger profiles_last_admin
  before update of role on profiles
  for each row execute function protect_last_admin();

-- ---------- Audit log ----------
-- Every admin and moderator action, written by triggers. Members can't read
-- it; nobody can change or delete it through the API.

create table if not exists audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid references profiles (id) on delete set null,
  action text not null,
  target text,
  detail jsonb not null default '{}'
);

create index if not exists audit_log_at_idx on audit_log (at desc);

create or replace function log_action(p_action text, p_target text, p_detail jsonb default '{}') returns void
language sql security definer set search_path = public as $$
  insert into audit_log (actor_id, action, target, detail)
  values (auth.uid(), p_action, p_target, coalesce(p_detail, '{}'::jsonb));
$$;

-- Only the database's own triggers and functions may write to the log.
revoke execute on function log_action(text, text, jsonb) from public;
do $$ begin
  revoke execute on function log_action(text, text, jsonb) from anon, authenticated;
exception when undefined_object then null;
end $$;

create or replace function audit_roles() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role is distinct from new.role then
    perform log_action('member.role', new.username, jsonb_build_object('id', new.id, 'from', old.role, 'to', new.role));
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_audit on profiles;
create trigger profiles_audit
  after update of role on profiles
  for each row execute function audit_roles();

-- ---------- Forum ----------

create table if not exists categories (
  slug text primary key,
  name text not null,
  name_tr text,
  description text not null default '',
  description_tr text,
  "order" int not null default 0
);

create table if not exists threads (
  id uuid primary key default gen_random_uuid(),
  category text not null references categories (slug) on update cascade,
  title text not null check (char_length(title) between 8 and 120),
  -- null once the author deletes their account; the thread stays as "former member".
  author_id uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  reply_count int not null default 0,
  pinned boolean not null default false,
  hidden boolean not null default false
);

create index if not exists threads_category_idx on threads (category, last_activity_at desc);
create index if not exists threads_author_idx on threads (author_id);

create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references threads (id) on delete cascade,
  author_id uuid references profiles (id) on delete set null,
  body text not null check (char_length(body) between 10 and 5000),
  created_at timestamptz not null default now(),
  hidden boolean not null default false
);

create index if not exists posts_thread_idx on posts (thread_id, created_at);
create index if not exists posts_author_idx on posts (author_id);

-- Reply count and last activity follow the visible posts.
create or replace function refresh_thread_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  tid uuid := coalesce(new.thread_id, old.thread_id);
begin
  update threads t set
    reply_count = greatest((select count(*) from posts p where p.thread_id = tid and not p.hidden) - 1, 0),
    last_activity_at = coalesce((select max(p.created_at) from posts p where p.thread_id = tid and not p.hidden), t.created_at)
  where t.id = tid;
  return null;
end;
$$;

drop trigger if exists on_post_created on posts;
drop trigger if exists posts_activity on posts;
create trigger posts_activity
  after insert or delete or update of hidden on posts
  for each row execute function refresh_thread_activity();

create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts (id) on delete cascade,
  reporter_id uuid not null references profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 500),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  unique (post_id, reporter_id)
);

create index if not exists reports_open_idx on reports (status, created_at);

-- Categories with thread counts. security_invoker: counts respect the reader's
-- rights, so hidden threads aren't counted for members.
create or replace view category_overview with (security_invoker = true) as
  select c.slug, c.name, c.name_tr, c.description, c.description_tr, c."order",
         count(t.id)::int as thread_count,
         max(t.last_activity_at) as last_activity_at
    from categories c
    left join threads t on t.category = c.slug
   group by c.slug;

-- A thread and its first post in one step, so there's never a thread without a post.
-- security invoker: the caller's own rights (and spam brakes) apply.
create or replace function create_thread(p_category text, p_title text, p_body text) returns threads
language plpgsql security invoker set search_path = public as $$
declare
  t threads;
begin
  insert into threads (category, title, author_id)
  values (p_category, btrim(p_title), auth.uid())
  returning * into t;

  insert into posts (thread_id, author_id, body)
  values (t.id, auth.uid(), btrim(p_body));

  return t;
end;
$$;

-- Moderation log for threads and posts.
create or replace function audit_threads() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    perform log_action('thread.delete', old.title, jsonb_build_object('id', old.id));
    return old;
  end if;
  if old.pinned is distinct from new.pinned then
    perform log_action(case when new.pinned then 'thread.pin' else 'thread.unpin' end, new.title, jsonb_build_object('id', new.id));
  end if;
  if old.hidden is distinct from new.hidden then
    perform log_action(case when new.hidden then 'thread.hide' else 'thread.unhide' end, new.title, jsonb_build_object('id', new.id));
  end if;
  return new;
end;
$$;

drop trigger if exists threads_audit on threads;
create trigger threads_audit
  after update of pinned, hidden or delete on threads
  for each row execute function audit_threads();

create or replace function audit_posts() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  title text;
begin
  -- Posts removed together with their thread are covered by 'thread.delete'.
  if pg_trigger_depth() > 1 then
    return coalesce(new, old);
  end if;
  select t.title into title from threads t where t.id = coalesce(new.thread_id, old.thread_id);
  if tg_op = 'DELETE' then
    perform log_action('post.delete', title, jsonb_build_object('post', old.id, 'thread', old.thread_id));
    return old;
  end if;
  if old.hidden is distinct from new.hidden then
    perform log_action(case when new.hidden then 'post.hide' else 'post.unhide' end, title,
                       jsonb_build_object('post', new.id, 'thread', new.thread_id));
  end if;
  return new;
end;
$$;

drop trigger if exists posts_audit on posts;
create trigger posts_audit
  after update of hidden or delete on posts
  for each row execute function audit_posts();

-- Closes every open report on a post; optionally hides the post. Moderators only.
create or replace function resolve_reports(p_post uuid, p_hide boolean) returns int
language plpgsql security definer set search_path = public as $$
declare
  n int;
  title text;
begin
  if not is_moderator() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_hide then
    update posts set hidden = true where id = p_post and not hidden;
  end if;
  update reports set status = 'closed' where post_id = p_post and status = 'open';
  get diagnostics n = row_count;
  select t.title into title from posts p join threads t on t.id = p.thread_id where p.id = p_post;
  perform log_action('reports.close', title, jsonb_build_object('post', p_post, 'reports', n, 'hidden', p_hide));
  return n;
end;
$$;

-- Deletes the signed-in member's account. Their posts stay, without a name.
create or replace function delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if is_admin() and (select count(*) from profiles where role = 'admin') = 1 then
    raise exception 'last-admin' using errcode = 'P0001';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function delete_my_account() from public;
do $$ begin
  revoke execute on function delete_my_account() from anon;
  grant execute on function delete_my_account() to authenticated;
exception when undefined_object then null;
end $$;

-- ---------- Site content ----------
-- What the admin panel edits: one row per content file (games, trivia, crew,
-- services, site). The files in public/content/ are the starting point; a
-- row here replaces its file on the site the moment it's saved.

create table if not exists site_content (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references profiles (id) on delete set null
);

-- The content files the site knows. Rebuilt on every run, so new files are allowed after an update.
alter table site_content drop constraint if exists site_content_key_check;
alter table site_content add constraint site_content_key_check
  check (key in ('site', 'crew', 'services', 'games', 'trivia', 'works', 'voices', 'eva', 'faq'));

-- The last 50 versions of each file, in case a save needs undoing.
create table if not exists site_content_history (
  id bigint generated always as identity primary key,
  key text not null,
  data jsonb not null,
  saved_at timestamptz not null,
  saved_by uuid references profiles (id) on delete set null
);

create index if not exists site_content_history_key_idx on site_content_history (key, id desc);

create or replace function content_before_save() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

drop trigger if exists site_content_stamp on site_content;
create trigger site_content_stamp
  before insert or update on site_content
  for each row execute function content_before_save();

-- Keeps the previous version and logs what changed (items added, changed, removed by id).
create or replace function content_after_save() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  previous jsonb := case when tg_op = 'UPDATE' then old.data end;
  added int := 0;
  changed int := 0;
  removed int := 0;
begin
  if tg_op = 'UPDATE' then
    insert into site_content_history (key, data, saved_at, saved_by)
    values (old.key, old.data, old.updated_at, old.updated_by);
    delete from site_content_history h
     where h.key = old.key
       and h.id not in (select id from site_content_history where key = old.key order by id desc limit 50);
  end if;

  -- First save of a file: the database had no copy yet, so there's nothing to compare with.
  if tg_op = 'INSERT' then
    perform log_action('content.save', new.key, jsonb_build_object(
      'first', true,
      'items', case when jsonb_typeof(new.data) = 'array' then jsonb_array_length(new.data) end));
    return null;
  end if;

  if jsonb_typeof(new.data) = 'array' then
    with o as (
      select e.v ->> 'id' as id, e.v from jsonb_array_elements(
        case when jsonb_typeof(previous) = 'array' then previous else '[]'::jsonb end) as e(v)
    ), n as (
      select e.v ->> 'id' as id, e.v from jsonb_array_elements(new.data) as e(v)
    )
    select (select count(*) from n where not exists (select 1 from o where o.id = n.id)),
           (select count(*) from n join o on o.id = n.id where n.v <> o.v),
           (select count(*) from o where not exists (select 1 from n where n.id = o.id))
      into added, changed, removed;
  end if;

  perform log_action('content.save', new.key, jsonb_build_object('added', added, 'changed', changed, 'removed', removed));
  return null;
end;
$$;

drop trigger if exists site_content_audit on site_content;
create trigger site_content_audit
  after insert or update on site_content
  for each row execute function content_after_save();

-- ---------- Media (Supabase Storage) ----------
-- Voice recordings and cover images uploaded from the admin panel. Anyone can
-- open the files (public bucket); only admins can add, replace or remove them.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 10485760, array[
  'audio/mpeg', 'audio/ogg', 'audio/webm', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/aac',
  'image/jpeg', 'image/png', 'image/webp', 'image/gif'
])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admins upload media" on storage.objects;
create policy "admins upload media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_admin());
drop policy if exists "admins list media" on storage.objects;
create policy "admins list media" on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_admin());
drop policy if exists "admins replace media" on storage.objects;
create policy "admins replace media" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_admin()) with check (bucket_id = 'media' and public.is_admin());
drop policy if exists "admins delete media" on storage.objects;
create policy "admins delete media" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_admin());

-- ---------- Academy (later: courses) ----------
-- At first a course links out to the instructor's own sales page; no payments here.

create table if not exists courses (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references profiles (id) on delete cascade,
  title text not null check (char_length(title) between 5 and 120),
  description text not null default '',
  category text references categories (slug),
  price_label text,          -- display only, e.g. "€25"
  external_url text not null check (external_url ~ '^https://'),
  published boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Row Level Security ----------

alter table profiles enable row level security;
alter table categories enable row level security;
alter table threads enable row level security;
alter table posts enable row level security;
alter table reports enable row level security;
alter table courses enable row level security;
alter table audit_log enable row level security;
alter table site_content enable row level security;
alter table site_content_history enable row level security;

-- From 30 Oct 2026 Supabase no longer grants Data API access to new tables in
-- "public" automatically. These are the grants every table here had by default;
-- what each role may actually read or change is still decided by the RLS
-- policies below. (eva_events has its own, narrower grants further down.)
grant select, insert, update, delete
  on profiles, categories, threads, posts, reports, courses, audit_log, site_content, site_content_history
  to anon, authenticated, service_role;

-- Profiles: readable by everyone; members edit their own, but never their role.
drop policy if exists "profiles are public" on profiles;
create policy "profiles are public" on profiles for select using (true);
drop policy if exists "members edit own profile" on profiles;
create policy "members edit own profile" on profiles for update
  using (id = auth.uid())
  with check (id = auth.uid() and role = (select p.role from profiles p where p.id = auth.uid()));
drop policy if exists "admins assign roles" on profiles;
create policy "admins assign roles" on profiles for update using (is_admin()) with check (is_admin());

-- Categories: readable by everyone, written by admins.
drop policy if exists "categories are public" on categories;
create policy "categories are public" on categories for select using (true);
drop policy if exists "admins manage categories" on categories;
create policy "admins manage categories" on categories for all using (is_admin()) with check (is_admin());

-- Threads: visible unless hidden; members start them; moderators hide and pin.
drop policy if exists "threads are public" on threads;
create policy "threads are public" on threads for select using (not hidden or is_moderator());
drop policy if exists "members start threads" on threads;
create policy "members start threads" on threads for insert to authenticated
  with check (
    author_id = auth.uid()
    and not pinned and not hidden
    -- Spam brake: at most 3 threads per 10 minutes.
    and (select count(*) from threads t
          where t.author_id = auth.uid() and t.created_at > now() - interval '10 minutes') < 3
  );
drop policy if exists "moderators manage threads" on threads;
create policy "moderators manage threads" on threads for update using (is_moderator()) with check (is_moderator());
drop policy if exists "moderators delete threads" on threads;
create policy "moderators delete threads" on threads for delete using (is_moderator());

-- Posts: same pattern; only into visible threads.
drop policy if exists "posts are public" on posts;
create policy "posts are public" on posts for select using (not hidden or is_moderator());
drop policy if exists "members reply" on posts;
create policy "members reply" on posts for insert to authenticated
  with check (
    author_id = auth.uid()
    and not hidden
    and exists (select 1 from threads t where t.id = thread_id and not t.hidden)
    -- Spam brake: at most 2 posts per 30 seconds.
    and (select count(*) from posts p
          where p.author_id = auth.uid() and p.created_at > now() - interval '30 seconds') < 2
  );
-- Note: author edits aren't used by the site yet. Before adding them, limit
-- them to the `body` column (column privileges).
drop policy if exists "authors edit own posts" on posts;
create policy "authors edit own posts" on posts for update
  using (author_id = auth.uid() and not hidden) with check (author_id = auth.uid() and not hidden);
drop policy if exists "moderators manage posts" on posts;
create policy "moderators manage posts" on posts for update using (is_moderator()) with check (is_moderator());
drop policy if exists "moderators delete posts" on posts;
create policy "moderators delete posts" on posts for delete using (is_moderator());

-- Reports: members file them, only moderators read and close them.
drop policy if exists "members report" on reports;
create policy "members report" on reports for insert to authenticated with check (reporter_id = auth.uid());
drop policy if exists "moderators read reports" on reports;
create policy "moderators read reports" on reports for select using (is_moderator());
drop policy if exists "moderators close reports" on reports;
create policy "moderators close reports" on reports for update using (is_moderator()) with check (is_moderator());

-- Audit log: moderators and admins read it. No write rules: only triggers write.
drop policy if exists "moderators read the log" on audit_log;
create policy "moderators read the log" on audit_log for select using (is_moderator());

-- Site content: everyone reads, admins write. History: admins read.
drop policy if exists "content is public" on site_content;
create policy "content is public" on site_content for select using (true);
drop policy if exists "admins add content" on site_content;
create policy "admins add content" on site_content for insert with check (is_admin());
drop policy if exists "admins update content" on site_content;
create policy "admins update content" on site_content for update using (is_admin()) with check (is_admin());
drop policy if exists "admins read content history" on site_content_history;
create policy "admins read content history" on site_content_history for select using (is_admin());

-- Courses: published ones are public; instructors manage their own.
drop policy if exists "courses are public" on courses;
create policy "courses are public" on courses for select using (published or instructor_id = auth.uid() or is_admin());
drop policy if exists "instructors add courses" on courses;
create policy "instructors add courses" on courses for insert to authenticated
  with check (
    instructor_id = auth.uid()
    and exists (select 1 from profiles where id = auth.uid() and role in ('instructor', 'admin'))
  );
drop policy if exists "instructors edit own courses" on courses;
create policy "instructors edit own courses" on courses for update
  using (instructor_id = auth.uid() or is_admin()) with check (instructor_id = auth.uid() or is_admin());
drop policy if exists "instructors delete own courses" on courses;
create policy "instructors delete own courses" on courses for delete using (instructor_id = auth.uid() or is_admin());

-- ---------- E.V.A analytics ----------
-- One row per question E.V.A answered (kind 'answer'), plus the visitor's
-- 👍/👎 ('feedback') and clicks on "Write to the crew" ('handoff'). It shows
-- the crew which questions the FAQ is missing (Admin → E.V.A → Statistics).
--
-- Anonymous by design: no account, user id, IP address or name is stored. The
-- question text arrives with e-mails, phone, ID, IBAN and card numbers already
-- replaced by the browser (src/features/eva/analytics.ts). Rows older than 90
-- days are deleted (see purge_eva_events below).
--
-- Who may do what (Row Level Security):
--   insert  anyone, signed in or not; the CHECK constraints bound what a row can hold
--   select  moderators and admins
--   update  nobody
--   delete  admins

create table if not exists eva_events (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  kind text not null check (kind in ('answer', 'feedback', 'handoff')),
  -- The answer a row belongs to. An answer row's ref is its own id (made in the browser).
  ref uuid not null,
  locale text check (locale in ('en', 'tr')),
  mode text check (mode in ('quick', 'model', 'ai')),
  source text check (source in ('intent', 'faq', 'knowledge', 'fallback', 'model', 'ai')),
  smart boolean,
  entry text check (char_length(entry) <= 80),
  handoff boolean,
  ms int check (ms between 0 and 600000),
  question text check (char_length(question) <= 300),
  vote text check (vote in ('up', 'down')),
  -- Each kind carries what it needs and nothing else.
  constraint eva_events_shape check (
    case kind
      when 'answer' then locale is not null and mode is not null and source is not null
                         and smart is not null and handoff is not null and ms is not null
                         and question is not null and vote is null
      when 'feedback' then vote is not null and question is null and source is null
      else vote is null and question is null and source is null
    end
  )
);

-- Tables created before the AI answers existed only allow quick/model: widen the checks (safe to re-run).
alter table eva_events drop constraint if exists eva_events_mode_check;
alter table eva_events add constraint eva_events_mode_check check (mode in ('quick', 'model', 'ai'));
alter table eva_events drop constraint if exists eva_events_source_check;
alter table eva_events add constraint eva_events_source_check check (source in ('intent', 'faq', 'knowledge', 'fallback', 'model', 'ai'));

-- A vote or a click counts once per answer, and an answer is logged once.
create unique index if not exists eva_events_once on eva_events (kind, ref);
create index if not exists eva_events_at_idx on eva_events (at desc);

-- Deletes rows past the retention period (90 days). Called by the sweep below
-- and, if you like, by a schedule (see README); nobody can call it from the browser.
create or replace function purge_eva_events(p_days int default 90) returns int
language plpgsql security definer set search_path = public as $$
declare
  n int;
begin
  delete from eva_events where at < now() - make_interval(days => greatest(p_days, 1));
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function purge_eva_events(int) from public;
do $$ begin
  revoke execute on function purge_eva_events(int) from anon, authenticated;
exception when undefined_object then null;
end $$;

-- Retention without a scheduler: now and then (about 1 insert in 50) an insert
-- also sweeps old rows, like the history trimming of site_content above.
-- The index on `at` keeps the sweep cheap. For a hard daily guarantee, schedule
-- purge_eva_events() with pg_cron (README).
create or replace function eva_events_sweep() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if random() < 0.02 then
    perform purge_eva_events(90);
  end if;
  return null;
end;
$$;

drop trigger if exists eva_events_sweep on eva_events;
create trigger eva_events_sweep
  after insert on eva_events
  for each statement execute function eva_events_sweep();

alter table eva_events enable row level security;

-- No update rule exists, so nobody can change a row; the grants say the same.
do $$ begin
  revoke all on eva_events from anon, authenticated;
  grant insert on eva_events to anon, authenticated;
  grant select, delete on eva_events to authenticated;
  grant select, insert, delete on eva_events to service_role;
exception when undefined_object then null;
end $$;

drop policy if exists "anyone logs E.V.A events" on eva_events;
create policy "anyone logs E.V.A events" on eva_events for insert to anon, authenticated
  -- The time is the server's (the browser never sends it).
  with check (at > now() - interval '1 minute' and at < now() + interval '1 minute');
drop policy if exists "moderators read E.V.A events" on eva_events;
create policy "moderators read E.V.A events" on eva_events for select to authenticated using (is_moderator());
drop policy if exists "admins delete E.V.A events" on eva_events;
create policy "admins delete E.V.A events" on eva_events for delete to authenticated using (is_admin());

-- ---------- Seed data ----------

insert into categories (slug, name, name_tr, description, description_tr, "order") values
  ('dubbing', 'Dubbing & voice acting', 'Dublaj ve seslendirme',
   'Character work, demo reels, voices and casting calls.', 'Rol çalışması, demo kayıtlar, karakter sesleri ve kast duyuruları.', 1),
  ('studio', 'Home studio & audio', 'Ev stüdyosu ve ses tekniği',
   'Microphones, interfaces, acoustics and the recording chain.', 'Mikrofon, ses kartı, akustik ve kayıt zinciri.', 2),
  ('writing', 'Writing & scripts', 'Yazarlık ve senaryo',
   'Novels, game scripts, dialogue and feedback.', 'Roman, oyun senaryosu, diyalog yazımı ve geri bildirim.', 3),
  ('localization', 'Translation & localization', 'Çeviri ve lokalizasyon',
   'Game and visual novel translation, terminology, tone and adaptation.', 'Oyun ve görsel roman çevirisi, terminoloji, ton ve yerelleştirme.', 4),
  ('games', 'Games talk', 'Oyun konuşmaları',
   'What are you playing, what do you recommend, what let you down?', 'Ne oynuyorsun, ne öneriyorsun, neyi beğenmedin?', 5),
  ('showcase', 'Showcase', 'Vitrin',
   'Share your recording, writing or project and get notes from people who know the craft.', 'Kaydını, yazını ya da projeni paylaş; işini bilenlerden geri bildirim al.', 6)
on conflict (slug) do nothing;
