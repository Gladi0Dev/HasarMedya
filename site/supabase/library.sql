-- ============================================================================
-- The member's personal library: marks on games and courses.
--
--   game   want | played | not_interested   (item_id = the game's id from content)
--   course interested                        (item_id = the course's id)
--
-- Run this ONCE on a database that already has supabase/schema.sql applied (it
-- uses profiles). It does not need any other file and no other file needs it,
-- so the order against xp.sql, academy.sql and the rest does not matter. Safe
-- to run again: the table uses "if not exists", policies are dropped and
-- recreated.
--
-- Until it has been run the site keeps working: the marks are then kept in the
-- browser (key hasar:library) and moved up to this table the first time a
-- member opens the site after it exists (rows already here win a clash).
--
-- Security model
--   * Row Level Security: a member reads, writes and deletes only their own
--     rows (user_id = auth.uid()). anon has no grant at all.
--   * user_id references profiles on delete cascade, so deleting an account
--     (delete_my_account in schema.sql removes the auth user, which removes the
--     profile) removes every mark with it.
--   * Plain table access, no RPC: a mark is not a reward and nobody else sees it.
--   * Sizes are checked here as well as in the browser (item_id up to 120
--     characters). The number of rows per member is not limited.
-- ============================================================================

create table if not exists member_marks (
  user_id uuid not null references profiles (id) on delete cascade,
  item_kind text not null check (item_kind in ('game', 'course')),
  item_id text not null check (char_length(item_id) between 1 and 120),
  status text not null check (status in ('want', 'played', 'not_interested', 'interested')),
  updated_at timestamptz not null default now(),
  primary key (user_id, item_kind, item_id),
  -- Games take the first three statuses, courses only 'interested'.
  constraint member_marks_kind_status check (
    (item_kind = 'game' and status in ('want', 'played', 'not_interested'))
    or (item_kind = 'course' and status = 'interested')
  )
);

alter table member_marks enable row level security;

revoke all on member_marks from public, anon;
grant select, insert, update, delete on member_marks to authenticated;

drop policy if exists "member_marks_select_own" on member_marks;
create policy "member_marks_select_own" on member_marks
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "member_marks_insert_own" on member_marks;
create policy "member_marks_insert_own" on member_marks
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "member_marks_update_own" on member_marks;
create policy "member_marks_update_own" on member_marks
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "member_marks_delete_own" on member_marks;
create policy "member_marks_delete_own" on member_marks
  for delete to authenticated
  using (user_id = auth.uid());

-- Refresh PostgREST's schema cache so the table is visible straight away.
notify pgrst, 'reload schema';
