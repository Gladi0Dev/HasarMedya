-- ============================================================================
-- Academy covers: an optional cover picture for each course and each lesson.
--
-- Run this ONCE on a database that already has supabase/academy.sql applied.
-- Order: academy.sql, then this file. It does not depend on banners.sql,
-- xp.sql or academy-applications.sql. The optional sample content
-- (academy-seed.sql) can run before or after it; this file only fills covers
-- of the sample course when they are still empty. Safe to run again: columns
-- use "if not exists" and the default-cover updates touch only empty covers.
--
-- Until this file has run the site works as before, without covers: the
-- browser reads covers in a separate query and treats an error as "no
-- covers", and saving a course or lesson retries without the cover when the
-- column is missing (the editor is told that the SQL has to be run).
--
-- What a cover holds (one of)
--   * a ready-made key such as `studio` (the list lives in the site, in
--     config/banners.ts, so adding a picture needs no SQL change);
--   * an address starting with https://;
--   * a site path starting with media/ (a file in public/media/).
--   At most 500 characters, no "..", no spaces, quotes, parentheses,
--   backslashes or angle brackets (the value ends up inside a CSS url("...")).
--   The site checks the same rules before sending (isValidCover in
--   features/academy/types.ts).
--
-- Who can write
--   No new policy is needed. The existing update policies on academy_courses
--   and academy_lessons ("instructors edit own academy courses", "instructors
--   edit academy lessons") apply to the whole row, and the table grants are
--   table-wide (academy.sql), so the new columns are covered: an admin or the
--   course's own instructor may change them, nobody else. Reading follows the
--   existing select policies (published courses are public).
-- ============================================================================

alter table academy_courses add column if not exists cover text;
alter table academy_lessons add column if not exists cover text;

-- Added separately so a re-run never fails on an existing constraint.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'academy_courses_cover_check') then
    alter table academy_courses add constraint academy_courses_cover_check check (
      cover is null or (
        char_length(cover) <= 500
        and cover !~ '\.\.'
        and cover !~ '[[:space:]"''()\\<>]'
        and (cover ~ '^[a-z0-9-]{1,40}$' or cover ~ '^https://[^/]' or cover ~ '^media/[A-Za-z0-9_./%-]+$')
      )
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'academy_lessons_cover_check') then
    alter table academy_lessons add constraint academy_lessons_cover_check check (
      cover is null or (
        char_length(cover) <= 500
        and cover !~ '\.\.'
        and cover !~ '[[:space:]"''()\\<>]'
        and (cover ~ '^[a-z0-9-]{1,40}$' or cover ~ '^https://[^/]' or cover ~ '^media/[A-Za-z0-9_./%-]+$')
      )
    );
  end if;
end;
$$;

-- Default covers for the sample course (academy-seed.sql), only where empty.
-- Lessons are matched by their position in that course: 1 room, 2 mic, 3 gain,
-- 4 delivery, the same pictures the lessons already show in their text.
update academy_courses set cover = 'studio'
where slug = 'home-studio-voice' and cover is null;

update academy_lessons l set cover = 'media/academy/lesson-' || v.name || '.webp'
from academy_courses c,
  (values (1, 'room'), (2, 'mic'), (3, 'gain'), (4, 'delivery')) as v (pos, name)
where c.slug = 'home-studio-voice'
  and l.course_id = c.id
  and l.position = v.pos
  and l.cover is null;
