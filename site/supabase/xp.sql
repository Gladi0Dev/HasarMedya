-- ============================================================================
-- Experience points (XP): who earned what, awarded only by the database.
--
-- Run this ONCE on a database that already has supabase/schema.sql AND
-- supabase/academy.sql applied (it uses profiles, threads, posts,
-- academy_lessons and academy_progress). It is safe to run again: the table
-- uses "if not exists", policies and triggers are dropped and recreated,
-- functions use "create or replace".
--
-- Security model
--   * xp_events has Row Level Security and NO insert/update/delete policy and
--     no such grant. The browser can not write a single point. Members read
--     only their own rows; anon has no grant at all.
--   * The only writer is xp_award(), an internal security definer function that
--     nobody can execute through the API (execute is revoked from public, anon
--     and authenticated). It is called by the triggers below and by
--     xp_award_trivia() and xp_claim(), all of which are security definer too.
--   * The amounts live in xp_award() as a fixed table, never in a parameter, so
--     a caller can not pick its own reward. They match XP_VALUES in
--     src/features/xp/types.ts; change both together.
--   * unique (user_id, kind, ref) makes every award happen once: finishing the
--     same lesson twice, or re-sending the same trivia day, adds nothing.
--   * Forum XP (threads and replies together) is capped at 30 per UTC day. When
--     less than a full award is left, the rest is given; at 0 nothing is added.
--     The UTC day differs from the browser demo (local day), on purpose: the
--     server has no idea of a member's time zone.
--
-- What earns points
--   lesson   academy_progress insert (ref = lesson id)
--   quiz     the same insert when quiz_score is set (ref = lesson id)
--   course   when that insert completes every lesson of the course (ref = course id)
--   thread   threads insert, to the author (ref = thread id)
--   reply    posts insert, to the author (ref = post id), but NOT the opening post
--   trivia   xp_award_trivia() RPC, once per UTC day (ref = YYYY-MM-DD)
--   daily    xp_claim('daily'), once per UTC day: coming back while signed in
--            (ref = YYYY-MM-DD, taken from the server clock, never from the browser)
--   streak   given by xp_claim('daily') when the member has a 'daily' event on
--            each of the last 7 UTC days (or 14, 21, ...): the run of days ending
--            today is a multiple of 7 (ref = that day)
--   wizard   xp_claim('wizard'), once per UTC day (the game wizard was finished)
--   check    xp_claim('check'), once per UTC day (the recording check was run)
--   profile  xp_claim('profile'), once ever (ref = 'first'), only when
--            profiles.banner is set; does nothing when that column does not exist
--
-- Known limits (written down, not solved)
--   * 'wizard' and 'check' happen in the browser and the server can not verify
--     that they did: xp_claim() takes the member's word for it. That is why they
--     are small (5 and 10 XP) and once per UTC day. 'daily' is only a visit.
--   * xp_summary() also returns 'days' (the 'daily' refs of the last 90 days) and
--     'today' (every event since the UTC day began, at most 50). Older clients
--     ignore the extra fields.
--   * Trivia is played in the browser and its score is not checked on the
--     server, so anyone can call xp_award_trivia(). That is why it is small
--     (10 XP) and once a day.
--   * academy_submit_quiz() does "insert ... on conflict do update". The first
--     passing attempt inserts, so the insert trigger runs and awards. Later
--     passes hit the conflict and become an UPDATE, which fires no insert
--     trigger, so they award nothing. That is the wanted behaviour. Edge case:
--     a lesson completed WITHOUT a quiz (academy_complete_lesson) that later
--     gains a quiz and is then passed also takes the update path, so it never
--     earns the 'quiz' award. Not handled on purpose.
--   * Nothing is taken back: if a lesson, thread or post is deleted later, the
--     points stay.
-- ============================================================================

-- ---------- Table ----------

create table if not exists xp_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles (id) on delete cascade,
  kind text not null check (kind in (
    'lesson', 'quiz', 'course', 'thread', 'reply', 'trivia', 'daily', 'streak', 'wizard', 'check', 'profile'
  )),
  ref text not null check (char_length(ref) between 1 and 80),
  amount int not null check (amount > 0),
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);

create index if not exists xp_events_user_idx on xp_events (user_id, created_at desc);

-- "create table if not exists" leaves an older table's kind check as it was, so
-- replace it by looking the constraint up (its name is generated). Safe to run
-- again: it drops whatever check mentions "kind" and adds the current list.
do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.xp_events'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ~ '\mkind\M'
  loop
    execute format('alter table public.xp_events drop constraint %I', c.conname);
  end loop;
  alter table public.xp_events add constraint xp_events_kind_check check (kind in (
    'lesson', 'quiz', 'course', 'thread', 'reply', 'trivia', 'daily', 'streak', 'wizard', 'check', 'profile'
  ));
end $$;

-- ---------- Row Level Security ----------

alter table xp_events enable row level security;

-- Read only. No insert/update/delete policy and no such grant: see the top.
grant select on xp_events to authenticated;
do $$ begin
  grant select, insert, update, delete on xp_events to service_role;
exception when undefined_object then null;
end $$;

drop policy if exists "members read own xp" on xp_events;
create policy "members read own xp" on xp_events for select to authenticated
  using (user_id = auth.uid());

-- ---------- The one writer ----------

-- Gives one award. Internal: the amount comes from the fixed table below.
create or replace function xp_award(p_user uuid, p_kind text, p_ref text) returns void
language plpgsql security definer set search_path = public as $$
declare
  amt int;
  day_start timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  used int;
begin
  if p_user is null or p_ref is null or p_ref = '' then
    return;
  end if;

  amt := case p_kind
    when 'lesson' then 20
    when 'quiz' then 30
    when 'course' then 100
    when 'thread' then 10
    when 'reply' then 5
    when 'trivia' then 10
    when 'daily' then 5
    when 'streak' then 50
    when 'wizard' then 5
    when 'check' then 10
    when 'profile' then 15
    else null
  end;
  if amt is null then
    return;
  end if;

  if p_kind in ('thread', 'reply') then
    -- One forum award at a time per member, so two posts at once can not both
    -- read the same "used" figure and overshoot the cap.
    perform pg_advisory_xact_lock(hashtextextended('xp-forum:' || p_user::text, 0));
    select coalesce(sum(amount), 0)::int into used
    from xp_events
    where user_id = p_user and kind in ('thread', 'reply') and created_at >= day_start;
    amt := least(amt, greatest(30 - used, 0));
    if amt <= 0 then
      return;
    end if;
  end if;

  insert into xp_events (user_id, kind, ref, amount)
  values (p_user, p_kind, left(p_ref, 80), amt)
  on conflict (user_id, kind, ref) do nothing;
end;
$$;

-- ---------- Triggers ----------

-- Academy: a new progress row means a lesson was finished for the first time.
create or replace function xp_on_progress() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cid uuid;
  owner uuid;
begin
  select l.course_id, c.instructor_id into cid, owner
  from academy_lessons l join academy_courses c on c.id = l.course_id
  where l.id = new.lesson_id;
  -- No points for your own course: an instructor could otherwise publish
  -- one-line lessons and finish them for points, without limit. Admins are
  -- exempt: they can change the database anyway, and the first course belongs
  -- to an admin, who could not try the level system at all otherwise.
  if owner is not null and owner = new.user_id
     and not exists (select 1 from profiles p where p.id = new.user_id and p.role = 'admin') then
    return null;
  end if;

  perform xp_award(new.user_id, 'lesson', new.lesson_id::text);
  if new.quiz_score is not null then
    perform xp_award(new.user_id, 'quiz', new.lesson_id::text);
  end if;

  -- The course is done when no lesson of it is left without a progress row of this member.
  -- The new row is already visible here (after-insert trigger).
  if cid is not null and not exists (
    select 1
    from academy_lessons l
    where l.course_id = cid
      and not exists (select 1 from academy_progress p where p.user_id = new.user_id and p.lesson_id = l.id)
  ) then
    perform xp_award(new.user_id, 'course', cid::text);
  end if;
  return null;
end;
$$;

drop trigger if exists xp_progress_award on academy_progress;
create trigger xp_progress_award
  after insert on academy_progress
  for each row execute function xp_on_progress();

-- Forum: opening a thread. author_id is null only after an account is deleted
-- (never at insert time through the API), and xp_award ignores a null user.
create or replace function xp_on_thread() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform xp_award(new.author_id, 'thread', new.id::text);
  return null;
end;
$$;

drop trigger if exists xp_thread_award on threads;
create trigger xp_thread_award
  after insert on threads
  for each row execute function xp_on_thread();

-- Forum: a reply. create_thread() inserts the thread and then its opening post
-- in one transaction, so the opening post is the one whose thread has no other
-- post yet AND whose created_at equals the thread's (now() is the transaction
-- start, so both rows carry the same time). Anything else is a reply. The time
-- check keeps a first post added to an emptied thread (its opening post was
-- deleted) from being mistaken for the opener.
create or replace function xp_on_post() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  opener boolean;
begin
  if new.author_id is null then
    return null;
  end if;
  opener := not exists (select 1 from posts p where p.thread_id = new.thread_id and p.id <> new.id)
    and exists (select 1 from threads t where t.id = new.thread_id and t.created_at = new.created_at);
  if not opener then
    perform xp_award(new.author_id, 'reply', new.id::text);
  end if;
  return null;
end;
$$;

drop trigger if exists xp_post_award on posts;
create trigger xp_post_award
  after insert on posts
  for each row execute function xp_on_post();

-- ---------- RPCs ----------

-- Trivia: once per UTC day. The browser says "I played", the server can not
-- check the score, so this is small and capped by the day (see the top).
create or replace function xp_award_trivia() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'sign-in' using errcode = '42501';
  end if;
  perform xp_award(auth.uid(), 'trivia', to_char(now() at time zone 'utc', 'YYYY-MM-DD'));
end;
$$;

-- Claims an award the browser may ask for. The server decides everything that
-- matters: the day is the server's UTC day (the browser's ref is not even a
-- parameter), the amount comes from xp_award()'s fixed table, and the unique
-- key lets each claim land once. A streak is worked out here, not asked for.
--   daily, wizard, check  once per UTC day
--   profile               once ever, and only when profiles.banner is set
-- Anything else is an error. Wizard and check are the member's word (see the top).
create or replace function xp_claim(p_kind text) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'utc')::date;
  run int;
  has_banner boolean := false;
begin
  if uid is null then
    raise exception 'sign-in' using errcode = '42501';
  end if;

  if p_kind in ('daily', 'wizard', 'check') then
    perform xp_award(uid, p_kind, to_char(today, 'YYYY-MM-DD'));
    if p_kind = 'daily' then
      -- Length of the run of 'daily' days ending today: the first day, counting
      -- back from today, without one. Today's event was just written above.
      select coalesce(min(g), 366) into run
      from generate_series(0, 365) g
      where not exists (
        select 1 from xp_events e
        where e.user_id = uid and e.kind = 'daily' and e.ref = to_char(today - g, 'YYYY-MM-DD')
      );
      if run > 0 and run % 7 = 0 then
        perform xp_award(uid, 'streak', to_char(today, 'YYYY-MM-DD'));
      end if;
    end if;
  elsif p_kind = 'profile' then
    -- The banner column comes from supabase/banners.sql; without it, do nothing.
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = 'banner'
    ) then
      execute 'select exists (select 1 from profiles where id = $1 and banner is not null and banner <> '''')'
        into has_banner using uid;
      if has_banner then
        perform xp_award(uid, 'profile', 'first');
      end if;
    end if;
  else
    raise exception 'unknown kind' using errcode = '22023';
  end if;
end;
$$;

-- The signed-in member's total, latest 20 events, 'days' and 'today' (see the top).
-- security invoker: it only reads xp_events, so the table's own policy (own rows
-- only) is the protection and the function needs no extra rights. Signed out, it
-- returns the empty summary.
create or replace function xp_summary() returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'xp', (select coalesce(sum(e.amount), 0)::int from xp_events e where e.user_id = auth.uid()),
    'recent', coalesce(
      (select jsonb_agg(
         jsonb_build_object('kind', r.kind, 'ref', r.ref, 'amount', r.amount, 'at', r.created_at)
         order by r.created_at desc, r.id desc)
       from (
         select e.id, e.kind, e.ref, e.amount, e.created_at
         from xp_events e
         where e.user_id = auth.uid()
         order by e.created_at desc, e.id desc
         limit 20
       ) r),
      '[]'::jsonb),
    -- The 'daily' days of the last 90 days, newest first: enough to show a streak.
    'days', coalesce(
      (select jsonb_agg(d.ref order by d.ref desc)
       from (
         select e.ref
         from xp_events e
         where e.user_id = auth.uid()
           and e.kind = 'daily'
           and e.ref >= to_char((now() at time zone 'utc') - interval '90 days', 'YYYY-MM-DD')
         order by e.ref desc
         limit 90
       ) d),
      '[]'::jsonb),
    -- Everything since the UTC day began, so "today's tasks" never depend on the latest 20.
    'today', coalesce(
      (select jsonb_agg(
         jsonb_build_object('kind', r.kind, 'ref', r.ref, 'amount', r.amount, 'at', r.created_at)
         order by r.created_at desc, r.id desc)
       from (
         select e.id, e.kind, e.ref, e.amount, e.created_at
         from xp_events e
         where e.user_id = auth.uid()
           and e.created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'
         order by e.created_at desc, e.id desc
         limit 50
       ) r),
      '[]'::jsonb)
  );
$$;

-- ---------- Who may call what ----------

revoke execute on function xp_award(uuid, text, text) from public;
revoke execute on function xp_on_progress() from public;
revoke execute on function xp_on_thread() from public;
revoke execute on function xp_on_post() from public;
revoke execute on function xp_award_trivia() from public;
revoke execute on function xp_claim(text) from public;
revoke execute on function xp_summary() from public;
do $$ begin
  revoke execute on function xp_award(uuid, text, text) from anon, authenticated;
  revoke execute on function xp_on_progress() from anon, authenticated;
  revoke execute on function xp_on_thread() from anon, authenticated;
  revoke execute on function xp_on_post() from anon, authenticated;
  revoke execute on function xp_award_trivia() from anon;
  revoke execute on function xp_claim(text) from anon;
  revoke execute on function xp_summary() from anon;
  grant execute on function xp_award_trivia() to authenticated;
  grant execute on function xp_claim(text) to authenticated;
  grant execute on function xp_summary() to authenticated;
exception when undefined_object then null;
end $$;

-- ---------- Catch up ----------

-- Lessons finished before the trigger existed, or by an admin on their own
-- course before admins were exempt, earned nothing. Give those awards now, by
-- the same rules as xp_on_progress(). xp_award() never pays twice, so running
-- this again adds nothing.
do $$
declare
  r record;
begin
  for r in
    select p.user_id, p.lesson_id, p.quiz_score, l.course_id
    from academy_progress p
    join academy_lessons l on l.id = p.lesson_id
    join academy_courses c on c.id = l.course_id
    where c.instructor_id is distinct from p.user_id
       or exists (select 1 from profiles a where a.id = p.user_id and a.role = 'admin')
  loop
    perform xp_award(r.user_id, 'lesson', r.lesson_id::text);
    if r.quiz_score is not null then
      perform xp_award(r.user_id, 'quiz', r.lesson_id::text);
    end if;
    if not exists (
      select 1 from academy_lessons l2
      where l2.course_id = r.course_id
        and not exists (select 1 from academy_progress p2 where p2.user_id = r.user_id and p2.lesson_id = l2.id)
    ) then
      perform xp_award(r.user_id, 'course', r.course_id::text);
    end if;
  end loop;
end $$;
