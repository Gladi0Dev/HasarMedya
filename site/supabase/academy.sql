-- ============================================================================
-- Academy: courses, lessons, quizzes and learner progress.
--
-- Run this ONCE on a database that already has supabase/schema.sql applied
-- (it uses profiles, is_admin() and the `role` type from there). It is safe to
-- run again: tables use "if not exists", policies are dropped and recreated,
-- functions use "create or replace".
--
-- The existing `courses` table (links to an instructor's own page) is not
-- touched. These tables are the Academy's own lessons.
--
-- How the quiz answers stay secret
--   * academy_quiz_questions holds `correct_index`. Its select policy lets only
--     the course's own instructor and admins read rows, and anon gets no grant
--     at all. Everyone else reads questions through academy_quiz(), a function
--     that never returns correct_index.
--   * Learners cannot write academy_progress: there is no insert/update/delete
--     policy and no such grant. Only academy_complete_lesson() and
--     academy_submit_quiz() (security definer) write it, and the quiz is graded
--     on the server.
--   * Decision on the questions table grant: authenticated gets select/insert/
--     update/delete, and Row Level Security is what limits select to the owner
--     and admins. A grant-free table with every instructor action behind
--     functions was considered safer on paper but would need a whole set of
--     authoring functions; the policy is the same kind of protection the rest
--     of schema.sql relies on. anon has no grant on the table, so the
--     public key can not even attempt a read. Nobody should ever add a broad
--     select policy to this table; that would leak the answers.
--
-- Errors from the functions are plain messages the browser maps to codes:
-- 'sign-in', 'not-found', 'quiz-required', 'invalid'.
-- ============================================================================

-- ---------- Tables ----------

create table if not exists academy_courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title_tr text not null check (char_length(title_tr) between 3 and 140),
  title_en text not null check (char_length(title_en) between 3 and 140),
  summary_tr text not null default '' check (char_length(summary_tr) <= 600),
  summary_en text not null default '' check (char_length(summary_en) <= 600),
  level text not null default 'beginner' check (level in ('beginner', 'intermediate', 'advanced')),
  instructor_id uuid not null references profiles (id) on delete cascade,
  position int not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists academy_lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references academy_courses (id) on delete cascade,
  position int not null check (position > 0),
  title_tr text not null check (char_length(title_tr) between 2 and 140),
  title_en text not null check (char_length(title_en) between 2 and 140),
  body_tr text not null default '' check (char_length(body_tr) <= 20000),
  body_en text not null default '' check (char_length(body_en) <= 20000),
  minutes int not null default 5 check (minutes > 0 and minutes <= 600),
  unique (course_id, position)
);

create table if not exists academy_quiz_questions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references academy_lessons (id) on delete cascade,
  position int not null check (position > 0),
  prompt_tr text not null check (char_length(prompt_tr) between 2 and 400),
  prompt_en text not null check (char_length(prompt_en) between 2 and 400),
  options_tr text[] not null,
  options_en text[] not null,
  correct_index int not null check (correct_index >= 0),
  unique (lesson_id, position),
  -- 2 to 6 options in each language, the same number in both, and an answer that exists.
  check (cardinality(options_tr) between 2 and 6),
  check (cardinality(options_en) = cardinality(options_tr)),
  check (correct_index < cardinality(options_tr))
);

create table if not exists academy_progress (
  user_id uuid not null references profiles (id) on delete cascade,
  lesson_id uuid not null references academy_lessons (id) on delete cascade,
  completed_at timestamptz not null default now(),
  quiz_score int check (quiz_score >= 0),
  quiz_total int check (quiz_total > 0),
  primary key (user_id, lesson_id),
  check (quiz_score is null or (quiz_total is not null and quiz_score <= quiz_total))
);

create index if not exists academy_courses_order_idx on academy_courses (position, created_at);
create index if not exists academy_courses_instructor_idx on academy_courses (instructor_id);
create index if not exists academy_lessons_course_idx on academy_lessons (course_id, position);
create index if not exists academy_quiz_lesson_idx on academy_quiz_questions (lesson_id, position);
create index if not exists academy_progress_lesson_idx on academy_progress (lesson_id);

-- ---------- Helpers ----------

-- May the signed-in member change this course's lessons and questions? Its own
-- instructor (role 'instructor') or an admin. security definer so policies on
-- the child tables do not trip over the course table's own policies.
create or replace function academy_can_edit(p_course uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or exists (
    select 1
    from academy_courses c
    join profiles p on p.id = auth.uid()
    where c.id = p_course and c.instructor_id = auth.uid() and p.role = 'instructor'
  );
$$;

-- Is this course published? (Used by the policies of the lessons table.)
create or replace function academy_is_published(p_course uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from academy_courses where id = p_course and published);
$$;

-- ---------- Row Level Security ----------

alter table academy_courses enable row level security;
alter table academy_lessons enable row level security;
alter table academy_quiz_questions enable row level security;
alter table academy_progress enable row level security;

-- New tables get no automatic Data API access (see schema.sql), so say what
-- each role may try. What it may actually do is decided by the policies below.
-- Questions: no anon grant at all (see the note at the top). Progress: select
-- only; writes go through the functions.
grant select on academy_courses, academy_lessons to anon, authenticated;
grant insert, update, delete on academy_courses, academy_lessons to authenticated;
grant select, insert, update, delete on academy_quiz_questions to authenticated;
grant select on academy_progress to authenticated;
grant select, insert, update, delete on academy_courses, academy_lessons, academy_quiz_questions, academy_progress
  to service_role;

-- Courses: published ones are public (the owner and admins also see drafts).
drop policy if exists "academy courses are public" on academy_courses;
create policy "academy courses are public" on academy_courses for select
  using (published or instructor_id = auth.uid() or is_admin());
drop policy if exists "instructors add academy courses" on academy_courses;
create policy "instructors add academy courses" on academy_courses for insert to authenticated
  with check (
    is_admin()
    or (instructor_id = auth.uid()
        and exists (select 1 from profiles where id = auth.uid() and role = 'instructor'))
  );
drop policy if exists "instructors edit own academy courses" on academy_courses;
create policy "instructors edit own academy courses" on academy_courses for update to authenticated
  using (is_admin() or (instructor_id = auth.uid()
        and exists (select 1 from profiles where id = auth.uid() and role = 'instructor')))
  with check (is_admin() or (instructor_id = auth.uid()
        and exists (select 1 from profiles where id = auth.uid() and role = 'instructor')));
drop policy if exists "instructors delete own academy courses" on academy_courses;
create policy "instructors delete own academy courses" on academy_courses for delete to authenticated
  using (is_admin() or (instructor_id = auth.uid()
        and exists (select 1 from profiles where id = auth.uid() and role = 'instructor')));

-- Lessons: public when the course is published; written by the course's owner or an admin.
drop policy if exists "academy lessons are public" on academy_lessons;
create policy "academy lessons are public" on academy_lessons for select
  using (academy_is_published(course_id) or academy_can_edit(course_id));
drop policy if exists "instructors add academy lessons" on academy_lessons;
create policy "instructors add academy lessons" on academy_lessons for insert to authenticated
  with check (academy_can_edit(course_id));
drop policy if exists "instructors edit academy lessons" on academy_lessons;
create policy "instructors edit academy lessons" on academy_lessons for update to authenticated
  using (academy_can_edit(course_id)) with check (academy_can_edit(course_id));
drop policy if exists "instructors delete academy lessons" on academy_lessons;
create policy "instructors delete academy lessons" on academy_lessons for delete to authenticated
  using (academy_can_edit(course_id));

-- Questions: NEVER readable by learners (correct_index). Owner and admins only.
drop policy if exists "owners read academy questions" on academy_quiz_questions;
create policy "owners read academy questions" on academy_quiz_questions for select to authenticated
  using (exists (select 1 from academy_lessons l where l.id = lesson_id and academy_can_edit(l.course_id)));
drop policy if exists "owners add academy questions" on academy_quiz_questions;
create policy "owners add academy questions" on academy_quiz_questions for insert to authenticated
  with check (exists (select 1 from academy_lessons l where l.id = lesson_id and academy_can_edit(l.course_id)));
drop policy if exists "owners edit academy questions" on academy_quiz_questions;
create policy "owners edit academy questions" on academy_quiz_questions for update to authenticated
  using (exists (select 1 from academy_lessons l where l.id = lesson_id and academy_can_edit(l.course_id)))
  with check (exists (select 1 from academy_lessons l where l.id = lesson_id and academy_can_edit(l.course_id)));
drop policy if exists "owners delete academy questions" on academy_quiz_questions;
create policy "owners delete academy questions" on academy_quiz_questions for delete to authenticated
  using (exists (select 1 from academy_lessons l where l.id = lesson_id and academy_can_edit(l.course_id)));

-- Progress: a learner reads only their own rows. No write policies: the
-- functions below are the only way in.
drop policy if exists "learners read own progress" on academy_progress;
create policy "learners read own progress" on academy_progress for select to authenticated
  using (user_id = auth.uid());

-- ---------- Functions ----------

-- The quiz as a learner sees it: no correct_index. Only for lessons of a
-- published course.
create or replace function academy_quiz(lesson uuid)
returns table (id uuid, "position" int, prompt_tr text, prompt_en text, options_tr text[], options_en text[])
language sql stable security definer set search_path = public as $$
  select q.id, q.position, q.prompt_tr, q.prompt_en, q.options_tr, q.options_en
  from academy_quiz_questions q
  join academy_lessons l on l.id = q.lesson_id
  join academy_courses c on c.id = l.course_id
  where q.lesson_id = lesson and c.published
  order by q.position;
$$;

-- How many questions each lesson of a course has, so the lesson list can show
-- which lessons have a quiz without exposing the questions.
create or replace function academy_quiz_counts(course uuid)
returns table (lesson_id uuid, questions int)
language sql stable security definer set search_path = public as $$
  select l.id, count(q.id)::int
  from academy_lessons l
  join academy_courses c on c.id = l.course_id
  left join academy_quiz_questions q on q.lesson_id = l.id
  where l.course_id = course and c.published
  group by l.id;
$$;

-- Marks a lesson WITHOUT a quiz as finished. Twice is fine.
create or replace function academy_complete_lesson(lesson uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'sign-in' using errcode = '42501';
  end if;
  if not exists (
    select 1 from academy_lessons l join academy_courses c on c.id = l.course_id
    where l.id = lesson and c.published
  ) then
    raise exception 'not-found' using errcode = 'P0002';
  end if;
  if exists (select 1 from academy_quiz_questions q where q.lesson_id = lesson) then
    raise exception 'quiz-required' using errcode = 'P0001';
  end if;
  insert into academy_progress (user_id, lesson_id) values (auth.uid(), lesson)
  on conflict do nothing;
end;
$$;

-- Grades a quiz on the server. answers[i] is the chosen option (from 0) for
-- question i in position order. Passing (70% or more) finishes the lesson and
-- stores the score; a failed attempt writes nothing.
create or replace function academy_submit_quiz(lesson uuid, answers int[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  qs academy_quiz_questions[];
  q academy_quiz_questions;
  n int;
  i int := 0;
  hits boolean[] := '{}';
  ok boolean;
  pts int := 0;
  did_pass boolean;
begin
  if auth.uid() is null then
    raise exception 'sign-in' using errcode = '42501';
  end if;
  if not exists (
    select 1 from academy_lessons l join academy_courses c on c.id = l.course_id
    where l.id = lesson and c.published
  ) then
    raise exception 'not-found' using errcode = 'P0002';
  end if;

  select array_agg(t order by t.position) into qs from academy_quiz_questions t where t.lesson_id = lesson;
  n := coalesce(cardinality(qs), 0);
  -- A lesson without questions has nothing to grade, and the answer count must match.
  if n = 0 or coalesce(cardinality(answers), 0) <> n then
    raise exception 'invalid' using errcode = 'P0001';
  end if;

  foreach q in array qs loop
    i := i + 1;
    if answers[i] is null or answers[i] < 0 or answers[i] >= cardinality(q.options_tr) then
      raise exception 'invalid' using errcode = 'P0001';
    end if;
    ok := answers[i] = q.correct_index;
    hits := hits || ok;
    if ok then pts := pts + 1; end if;
  end loop;

  -- 70% or more, in whole numbers: pts / n >= 0.7
  did_pass := pts * 10 >= n * 7;
  if did_pass then
    insert into academy_progress (user_id, lesson_id, quiz_score, quiz_total)
    values (auth.uid(), lesson, pts, n)
    on conflict (user_id, lesson_id) do update
      set quiz_score = excluded.quiz_score, quiz_total = excluded.quiz_total;
  end if;

  return jsonb_build_object('correct', to_jsonb(hits), 'score', pts, 'total', n, 'passed', did_pass);
end;
$$;

-- Who may call what. Functions are executable by everyone by default, so take
-- that away first. The "do" blocks keep the script working on a plain
-- Postgres without the Supabase roles.
revoke execute on function academy_can_edit(uuid) from public;
revoke execute on function academy_is_published(uuid) from public;
revoke execute on function academy_quiz(uuid) from public;
revoke execute on function academy_quiz_counts(uuid) from public;
revoke execute on function academy_complete_lesson(uuid) from public;
revoke execute on function academy_submit_quiz(uuid, int[]) from public;
do $$ begin
  -- The helpers are used inside policies, which run as the calling role.
  grant execute on function academy_can_edit(uuid) to anon, authenticated;
  grant execute on function academy_is_published(uuid) to anon, authenticated;
  grant execute on function academy_quiz(uuid) to anon, authenticated;
  grant execute on function academy_quiz_counts(uuid) to anon, authenticated;
  -- Progress needs a signed-in member.
  revoke execute on function academy_complete_lesson(uuid) from anon;
  revoke execute on function academy_submit_quiz(uuid, int[]) from anon;
  grant execute on function academy_complete_lesson(uuid) to authenticated;
  grant execute on function academy_submit_quiz(uuid, int[]) to authenticated;
exception when undefined_object then null;
end $$;
