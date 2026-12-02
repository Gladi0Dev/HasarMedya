-- ============================================================================
-- Academy: instructor applications and admin approval.
--
-- Run this ONCE on a database that already has supabase/schema.sql AND
-- supabase/academy.sql applied (it uses profiles, the `role` type, is_admin()
-- and log_action() from schema.sql). It is safe to run again: the table and
-- indexes use "if not exists", policies are dropped and recreated, functions
-- use "create or replace".
--
-- How it is protected
--   * A member reads only their own applications; admins read all of them.
--     anon has no grant on the table at all.
--   * Nobody writes the table directly: there is no insert/update/delete
--     policy and no such grant for browsers. Applying goes through
--     academy_apply() and deciding through academy_decide_application(), both
--     security definer, so the checks below cannot be skipped.
--   * A member has at most one pending application (partial unique index).
--   * Approving turns a plain `member` into `instructor`. A moderator or an
--     admin keeps their role; only the application is marked approved. The
--     role update fires the existing audit_roles trigger ('member.role'), and
--     the decision itself is logged as 'application.approve' / 'application.reject'.
--
-- Errors from the functions are plain messages the browser maps to codes:
-- 'sign-in', 'forbidden', 'not-found', 'invalid', 'already-pending',
-- 'already-instructor', 'already-decided'.
-- ============================================================================

-- ---------- Table ----------

create table if not exists instructor_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  field text not null check (char_length(btrim(field)) between 3 and 80),
  pitch text not null check (char_length(btrim(pitch)) between 40 and 1500),
  link text check (link is null or (char_length(link) <= 300 and link ~ '^https://[^[:space:]]+$')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references profiles (id) on delete set null,
  -- Pending exactly while undecided.
  check ((status = 'pending') = (decided_at is null))
);

-- One pending application per member.
create unique index if not exists instructor_applications_one_pending
  on instructor_applications (user_id) where status = 'pending';
create index if not exists instructor_applications_status_idx
  on instructor_applications (status, created_at);
create index if not exists instructor_applications_user_idx
  on instructor_applications (user_id, created_at desc);

-- ---------- Row Level Security ----------

alter table instructor_applications enable row level security;

-- New tables get no automatic Data API access (see schema.sql): take away
-- whatever a default may have given, then allow reading only. Writes go
-- through the two functions below.
do $$ begin
  revoke all on instructor_applications from anon, authenticated;
  grant select on instructor_applications to authenticated;
exception when undefined_object then null;
end $$;
do $$ begin
  grant select, insert, update, delete on instructor_applications to service_role;
exception when undefined_object then null;
end $$;

drop policy if exists "members read own applications" on instructor_applications;
create policy "members read own applications" on instructor_applications for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "admins read applications" on instructor_applications;
create policy "admins read applications" on instructor_applications for select to authenticated
  using (is_admin());

-- ---------- Functions ----------

-- Sends an application for the signed-in member and returns its id.
create or replace function academy_apply(p_field text, p_pitch text, p_link text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  my_role role;
  f text := btrim(coalesce(p_field, ''));
  p text := btrim(coalesce(p_pitch, ''));
  l text := nullif(btrim(coalesce(p_link, '')), '');
  new_id uuid;
begin
  if me is null then
    raise exception 'sign-in' using errcode = '42501';
  end if;
  select role into my_role from profiles where id = me;
  if my_role is null then
    raise exception 'sign-in' using errcode = '42501';
  end if;
  if my_role in ('instructor', 'admin') then
    raise exception 'already-instructor' using errcode = 'P0001';
  end if;

  if char_length(f) not between 3 and 80
     or char_length(p) not between 40 and 1500
     or (l is not null and (char_length(l) > 300 or l !~ '^https://[^[:space:]]+$')) then
    raise exception 'invalid' using errcode = 'P0001';
  end if;

  if exists (select 1 from instructor_applications where user_id = me and status = 'pending') then
    raise exception 'already-pending' using errcode = 'P0001';
  end if;

  begin
    insert into instructor_applications (user_id, field, pitch, link)
    values (me, f, p, l)
    returning id into new_id;
  exception when unique_violation then
    -- Two requests at once: the partial unique index lets only one through.
    raise exception 'already-pending' using errcode = 'P0001';
  end;
  return new_id;
end;
$$;

-- Approves or rejects a pending application. Admins only. `p_note` is the
-- reason shown to a rejected applicant (kept only for rejections).
create or replace function academy_decide_application(p_id uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  app instructor_applications;
  who text;
  reason text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if auth.uid() is null then
    raise exception 'sign-in' using errcode = '42501';
  end if;
  if not is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_approve is null or (reason is not null and char_length(reason) > 300) then
    raise exception 'invalid' using errcode = 'P0001';
  end if;

  -- Lock the row so two admins deciding at once cannot both win.
  select * into app from instructor_applications where id = p_id for update;
  if not found then
    raise exception 'not-found' using errcode = 'P0002';
  end if;
  if app.status <> 'pending' then
    raise exception 'already-decided' using errcode = 'P0001';
  end if;

  update instructor_applications
    set status = case when p_approve then 'approved' else 'rejected' end,
        note = case when p_approve then null else reason end,
        decided_at = now(),
        decided_by = auth.uid()
    where id = p_id;

  if p_approve then
    -- Only a plain member is promoted. A moderator or an admin keeps their role,
    -- and a later change of role by another admin is not undone.
    update profiles set role = 'instructor' where id = app.user_id and role = 'member';
  end if;

  select username into who from profiles where id = app.user_id;
  perform log_action(
    case when p_approve then 'application.approve' else 'application.reject' end,
    coalesce(who, ''),
    jsonb_build_object('application', p_id, 'user', app.user_id)
  );
end;
$$;

-- Who may call what. Functions are executable by everyone by default, so take
-- that away first; both need a signed-in member (the second one an admin,
-- which the function checks itself). The "do" block keeps the script working
-- on a plain Postgres without the Supabase roles.
revoke execute on function academy_apply(text, text, text) from public;
revoke execute on function academy_decide_application(uuid, boolean, text) from public;
do $$ begin
  revoke execute on function academy_apply(text, text, text) from anon;
  revoke execute on function academy_decide_application(uuid, boolean, text) from anon;
  grant execute on function academy_apply(text, text, text) to authenticated;
  grant execute on function academy_decide_application(uuid, boolean, text) to authenticated;
exception when undefined_object then null;
end $$;
