-- E.V.A upgrade for an existing Hasar Academy database (v0.5 schema already applied).
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- It only adds what E.V.A needs and is safe to run more than once. Everything runs in one
-- transaction: if any statement fails, nothing is changed.
-- (supabase/schema.sql contains the same statements for a fresh database.)

begin;

-- 1. Allow E.V.A's two content files (settings and FAQ) in site_content.
alter table site_content drop constraint if exists site_content_key_check;
alter table site_content add constraint site_content_key_check
  check (key in ('site', 'crew', 'services', 'games', 'trivia', 'works', 'voices', 'eva', 'faq'));

-- 2. Explicit grants (Supabase stops adding them automatically on 30 Oct 2026).
grant select, insert, update, delete
  on profiles, categories, threads, posts, reports, courses, audit_log, site_content, site_content_history
  to anon, authenticated, service_role;

-- 3. E.V.A analytics: feedback, unanswered questions, statistics.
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

commit;
