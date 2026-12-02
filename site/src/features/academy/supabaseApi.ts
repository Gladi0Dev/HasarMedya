import { forumApi } from '../forum/api'
import { supabase } from '../backend/supabase'
import { fetchBanners } from '../forum/banners'
import { type Profile, isAdmin } from '../forum/types'
import type { AcademyApi } from './api'
import { fetchCovers, withCover, writeCover } from './covers'
import {
  AcademyError,
  type AcademyErrorCode,
  type ApplicationInput,
  type ApplicationStatus,
  type Course,
  type CourseLevel,
  type EditableCourse,
  type InstructorApplication,
  type Lesson,
  type LessonEdit,
  type LessonSummary,
  type Progress,
  type QuestionInput,
  type QuizQuestion,
  type QuizResult,
  checkApplication,
  checkCourse,
  checkLesson
} from './types'

// The live Academy on Supabase. Grading and progress are decided in the
// database (supabase/academy.sql); the checks here only give friendlier errors.

// ---------- Rows as they come from PostgREST ----------

interface LessonRow {
  id: string
  course_id: string
  position: number
  title_tr: string
  title_en: string
  minutes: number
}

interface LessonFullRow extends LessonRow {
  body_tr: string
  body_en: string
}

interface CourseRow {
  id: string
  slug: string
  title_tr: string
  title_en: string
  summary_tr: string
  summary_en: string
  level: CourseLevel
  instructor: { id: string; username: string; display_name: string | null } | null
  lessons: Array<Pick<LessonRow, 'id' | 'minutes'>> | null
}

interface QuizRow {
  id: string
  position: number
  prompt_tr: string
  prompt_en: string
  options_tr: string[]
  options_en: string[]
}

interface CourseEditRow extends CourseRow {
  published: boolean
  position: number
}

/** A question with its answer key; only the course's editors can read these rows. */
interface QuestionEditRow extends QuizRow {
  correct_index: number
}

interface ApplicationRow {
  id: string
  user_id: string
  field: string
  pitch: string
  link: string | null
  status: ApplicationStatus
  note: string | null
  created_at: string
  decided_at: string | null
  applicant: { id: string; username: string; display_name: string | null } | null
}

// `!user_id` names the foreign key to follow: decided_by also points at profiles.
const APPLICATION =
  'id,user_id,field,pitch,link,status,note,created_at,decided_at,applicant:profiles!user_id(id,username,display_name)'

const toApplication = (r: ApplicationRow): InstructorApplication => ({
  id: r.id,
  userId: r.user_id,
  applicant: { id: r.applicant?.id ?? r.user_id, name: r.applicant?.display_name || r.applicant?.username || '' },
  field: r.field,
  pitch: r.pitch,
  link: r.link,
  status: r.status,
  note: r.note,
  createdAt: r.created_at,
  decidedAt: r.decided_at
})

const COURSE =
  'id,slug,title_tr,title_en,summary_tr,summary_en,level,instructor:profiles(id,username,display_name),lessons:academy_lessons(id,minutes)'
const COURSE_EDIT = `${COURSE},published,position`
// The lesson list never needs the (long) body text.
const LESSON = 'id,course_id,position,title_tr,title_en,minutes'

const toCourse = (r: CourseRow): Course => {
  const lessons = r.lessons ?? []
  return {
    id: r.id,
    slug: r.slug,
    title: { tr: r.title_tr, en: r.title_en },
    summary: { tr: r.summary_tr, en: r.summary_en },
    level: r.level,
    instructor: {
      id: r.instructor?.id ?? '',
      name: r.instructor?.display_name || r.instructor?.username || ''
    },
    lessonCount: lessons.length,
    minutes: lessons.reduce((sum, l) => sum + l.minutes, 0)
  }
}

const toEditable = (r: CourseEditRow): EditableCourse => ({ ...toCourse(r), published: r.published, position: r.position })

const toSummary = (r: LessonRow, hasQuiz: boolean): LessonSummary => ({
  id: r.id,
  courseId: r.course_id,
  order: r.position,
  title: { tr: r.title_tr, en: r.title_en },
  minutes: r.minutes,
  hasQuiz
})

const toQuestion = (r: QuizRow): QuizQuestion => ({
  id: r.id,
  prompt: { tr: r.prompt_tr, en: r.prompt_en },
  // Both languages have the same number of options (a table constraint).
  options: r.options_tr.map((tr, i) => ({ tr, en: r.options_en[i] ?? tr }))
})

// ---------- Errors ----------

type PgError = { code?: string; message?: string } | null

/** Turns a Supabase error into an AcademyError. The functions raise plain codes as messages. */
function toAcademyError(error: PgError): AcademyError {
  const message = error?.message ?? ''
  let code: AcademyErrorCode = 'failed'
  if (message.includes('quiz-required')) code = 'quiz-required'
  else if (message.includes('not-found')) code = 'not-found'
  else if (message.includes('already-pending') || error?.code === '23505') code = 'already-pending'
  else if (message.includes('already-instructor')) code = 'already-instructor'
  else if (message.includes('already-decided')) code = 'already-decided'
  else if (message.includes('invalid')) code = 'invalid'
  else if (message.includes('forbidden')) code = 'forbidden'
  else if (message.includes('sign-in') || error?.code === 'PGRST301' || error?.code === 'PGRST303') code = 'sign-in'
  else if (error?.code === '42501') code = 'forbidden'
  return new AcademyError(code)
}

function check(error: PgError): void {
  if (error) throw toAcademyError(error)
}

/**
 * Like check(), for writes. `unique` is what a duplicate (23505) means for that table; a CHECK constraint
 * (23514) means the input broke a limit; a refused row (42501, Row Level Security) is 'forbidden'.
 */
function checkWrite(error: PgError, unique: AcademyErrorCode): void {
  if (!error) return
  if (error.code === '23505') throw new AcademyError(unique)
  if (error.code === '23514' || error.code === '22P02') throw new AcademyError('invalid')
  throw toAcademyError(error)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((fn) => fn())
}

function requireSession(): string {
  const id = forumApi.session()?.id
  if (!id) throw new AcademyError('sign-in')
  return id
}

async function loadProgress(userId: string | null, courseId: string): Promise<Progress> {
  if (!userId) return { courseId, completedLessons: [] }
  const { data, error } = await supabase()
    .from('academy_progress')
    .select('lesson_id,lesson:academy_lessons!inner(course_id)')
    .eq('user_id', userId)
    .eq('lesson.course_id', courseId)
  check(error)
  const rows = data as unknown as Array<{ lesson_id: string }>
  return { courseId, completedLessons: rows.map((r) => r.lesson_id) }
}

/** The signed-in member, if they may edit courses at all. The database decides per course. */
function requireEditor(): Profile {
  const me = forumApi.session()
  if (!me) throw new AcademyError('sign-in')
  if (!isAdmin(me) && me.role !== 'instructor') throw new AcademyError('forbidden')
  return me
}

/** Positions are unique per course, so a reorder moves rows out of the way first. */
const PARKING = 1_000_000

/** Puts the lessons of a course in this order (ids must be all of them). */
async function applyOrder(courseId: string, ids: string[]): Promise<void> {
  const sb = supabase()
  const { data, error } = await sb.from('academy_lessons').select('id,position').eq('course_id', courseId).order('position')
  check(error)
  const current = data as Array<{ id: string; position: number }>
  const same = current.length === ids.length && new Set(ids).size === ids.length && current.every((l) => ids.includes(l.id))
  if (!same) throw new AcademyError('invalid')
  const moves = ids
    .map((id, i) => ({ id, target: i + 1, now: current.find((l) => l.id === id)?.position }))
    .filter((m) => m.now !== m.target)
  // Two passes: park the moving rows at unused positions, then settle them. Not atomic, but every
  // state in between is valid, and a failed run is repaired by reloading and ordering again.
  for (const m of moves) {
    const res = await sb.from('academy_lessons').update({ position: PARKING + m.target }).eq('id', m.id).select('id')
    checkWrite(res.error, 'conflict')
    if (!res.data?.length) throw new AcademyError('forbidden')
  }
  for (const m of moves) {
    const res = await sb.from('academy_lessons').update({ position: m.target }).eq('id', m.id).select('id')
    checkWrite(res.error, 'conflict')
  }
}

/** Makes the stored quiz equal `quiz`: rewrites rows by position, adds the extra ones, drops the surplus. */
async function replaceQuiz(lessonId: string, quiz: QuestionInput[]): Promise<void> {
  const sb = supabase()
  const { data, error } = await sb.from('academy_quiz_questions').select('id,position').eq('lesson_id', lessonId).order('position')
  check(error)
  const old = data as Array<{ id: string; position: number }>
  const rows = quiz.map((q) => ({
    prompt_tr: q.prompt.tr.trim(),
    prompt_en: q.prompt.en.trim(),
    options_tr: q.options.map((o) => o.tr.trim()),
    options_en: q.options.map((o) => o.en.trim()),
    correct_index: q.correct
  }))
  const shared = Math.min(old.length, rows.length)
  for (let i = 0; i < shared; i++) {
    const res = await sb.from('academy_quiz_questions').update(rows[i]).eq('id', old[i].id).select('id')
    checkWrite(res.error, 'conflict')
    if (!res.data?.length) throw new AcademyError('forbidden')
  }
  if (old.length > shared) {
    const res = await sb.from('academy_quiz_questions').delete().in('id', old.slice(shared).map((o) => o.id))
    checkWrite(res.error, 'conflict')
  }
  if (rows.length > shared) {
    const last = old.reduce((max, o) => Math.max(max, o.position), 0)
    const res = await sb
      .from('academy_quiz_questions')
      .insert(rows.slice(shared).map((r, k) => ({ ...r, lesson_id: lessonId, position: last + k + 1 })))
    checkWrite(res.error, 'conflict')
  }
}

/** The course a lesson belongs to, to return fresh progress after a write. */
async function courseOf(lessonId: string): Promise<string> {
  const { data, error } = await supabase().from('academy_lessons').select('course_id').eq('id', lessonId).maybeSingle()
  check(error)
  if (!data) throw new AcademyError('not-found')
  return (data as { course_id: string }).course_id
}

async function lessonForEdit(id: string): Promise<LessonEdit> {
  requireEditor()
  if (!UUID.test(id)) throw new AcademyError('not-found')
  const sb = supabase()
  const { data, error } = await sb.from('academy_lessons').select(`${LESSON},body_tr,body_en`).eq('id', id).maybeSingle()
  check(error)
  if (!data) throw new AcademyError('not-found')
  const row = data as LessonFullRow
  // The questions table only shows rows to editors, but a learner would just see an empty quiz:
  // ask the same helper the policies use, so a non-editor gets a clear 'forbidden'.
  const allowed = await sb.rpc('academy_can_edit', { p_course: row.course_id })
  check(allowed.error)
  if (allowed.data !== true) throw new AcademyError('forbidden')
  const questions = await sb
    .from('academy_quiz_questions')
    .select('id,position,prompt_tr,prompt_en,options_tr,options_en,correct_index')
    .eq('lesson_id', id)
    .order('position')
  check(questions.error)
  const cover = (await fetchCovers('academy_lessons', [row.id])).get(row.id)
  return {
    id: row.id,
    courseId: row.course_id,
    order: row.position,
    title: { tr: row.title_tr, en: row.title_en },
    minutes: row.minutes,
    body: { tr: row.body_tr, en: row.body_en },
    ...(cover ? { cover } : {}),
    quiz: (questions.data as QuestionEditRow[]).map((q) => ({
      prompt: { tr: q.prompt_tr, en: q.prompt_en },
      options: q.options_tr.map((tr, i) => ({ tr, en: q.options_en[i] ?? tr })),
      correct: q.correct_index
    }))
  } satisfies LessonEdit
}

// ---------- API ----------

export const supabaseAcademyApi: AcademyApi = {
  mode: 'live',

  async courses() {
    const { data, error } = await supabase()
      .from('academy_courses')
      .select(COURSE)
      .eq('published', true)
      .order('position')
      .order('created_at')
    check(error)
    const courses = (data as unknown as CourseRow[]).map(toCourse)
    const covers = await fetchCovers('academy_courses', courses.map((c) => c.id))
    return courses.map((c) => withCover(c, covers))
  },

  async course(slug) {
    const sb = supabase()
    const { data, error } = await sb.from('academy_courses').select(COURSE).eq('slug', slug).eq('published', true).maybeSingle()
    check(error)
    if (!data) return null
    const row = data as unknown as CourseRow

    const [lessonsRes, countsRes] = await Promise.all([
      sb.from('academy_lessons').select(LESSON).eq('course_id', row.id).order('position'),
      sb.rpc('academy_quiz_counts', { course: row.id })
    ])
    check(lessonsRes.error)
    check(countsRes.error)
    const withQuiz = new Set(
      (countsRes.data as Array<{ lesson_id: string; questions: number }>).filter((c) => c.questions > 0).map((c) => c.lesson_id)
    )
    const lessonRows = lessonsRes.data as LessonRow[]
    // Covers come from their own failure-tolerant queries (the column may not exist yet).
    const [courseCovers, lessonCovers] = await Promise.all([
      fetchCovers('academy_courses', [row.id]),
      fetchCovers('academy_lessons', lessonRows.map((l) => l.id))
    ])
    const course = withCover(toCourse(row), courseCovers)
    // Failure-tolerant: the banner column may not exist yet (see forum/banners.ts).
    const banner = course.instructor.id ? (await fetchBanners([course.instructor.id])).get(course.instructor.id) : undefined
    if (banner) course.instructor = { ...course.instructor, banner }
    return {
      course,
      lessons: lessonRows.map((l) => withCover(toSummary(l, withQuiz.has(l.id)), lessonCovers))
    }
  },

  async lesson(id) {
    if (!UUID.test(id)) return null
    const sb = supabase()
    const [lessonRes, quizRes] = await Promise.all([
      sb.from('academy_lessons').select(`${LESSON},body_tr,body_en`).eq('id', id).maybeSingle(),
      sb.rpc('academy_quiz', { lesson: id })
    ])
    check(lessonRes.error)
    check(quizRes.error)
    if (!lessonRes.data) return null
    const row = lessonRes.data as LessonFullRow
    const quiz = (quizRes.data as QuizRow[]).map(toQuestion)
    const cover = (await fetchCovers('academy_lessons', [row.id])).get(row.id)
    return {
      ...toSummary(row, quiz.length > 0),
      ...(cover ? { cover } : {}),
      body: { tr: row.body_tr, en: row.body_en },
      quiz
    } satisfies Lesson
  },

  async progress(courseId) {
    return loadProgress(forumApi.session()?.id ?? null, courseId)
  },

  async completeLesson(lessonId) {
    const userId = requireSession()
    const { error } = await supabase().rpc('academy_complete_lesson', { lesson: lessonId })
    check(error)
    const progress = await loadProgress(userId, await courseOf(lessonId))
    emit()
    return progress
  },

  async submitQuiz(lessonId, answers): Promise<QuizResult> {
    const userId = requireSession()
    const { data, error } = await supabase().rpc('academy_submit_quiz', { lesson: lessonId, answers })
    check(error)
    const result = data as { correct: boolean[]; score: number; total: number; passed: boolean }
    const progress = await loadProgress(userId, await courseOf(lessonId))
    if (result.passed) emit()
    return { correct: result.correct, score: result.score, total: result.total, passed: result.passed, progress }
  },

  async myApplication() {
    const id = forumApi.session()?.id
    if (!id) return null
    const { data, error } = await supabase()
      .from('instructor_applications')
      .select(APPLICATION)
      .eq('user_id', id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    check(error)
    return data ? toApplication(data as unknown as ApplicationRow) : null
  },

  async apply(input: ApplicationInput) {
    requireSession()
    if (checkApplication(input)) throw new AcademyError('invalid')
    const { data, error } = await supabase().rpc('academy_apply', {
      p_field: input.field.trim(),
      p_pitch: input.pitch.trim(),
      p_link: input.link?.trim() || null
    })
    check(error)
    // The function returns the new id; read the row back so the page shows what the server stored.
    const { data: row, error: readError } = await supabase()
      .from('instructor_applications')
      .select(APPLICATION)
      .eq('id', data as string)
      .single()
    check(readError)
    emit()
    return toApplication(row as unknown as ApplicationRow)
  },

  async applications(status?: ApplicationStatus | 'decided') {
    // Row Level Security decides who sees what: admins read every row, a member only their own.
    const base = supabase().from('instructor_applications').select(APPLICATION)
    const { data, error } = await (status === 'pending'
      ? base.eq('status', 'pending').order('created_at')
      : status === 'decided'
        ? base.neq('status', 'pending').order('decided_at', { ascending: false }).limit(50)
        : status
          ? base.eq('status', status).order('created_at', { ascending: false }).limit(200)
          : base.order('created_at', { ascending: false }).limit(200))
    check(error)
    return (data as unknown as ApplicationRow[]).map(toApplication)
  },

  async decideApplication(id, approve, note) {
    if (!UUID.test(id)) throw new AcademyError('not-found')
    const { error } = await supabase().rpc('academy_decide_application', {
      p_id: id,
      p_approve: approve,
      p_note: note?.trim() || null
    })
    check(error)
    emit()
  },

  async editableCourses() {
    const me = requireEditor()
    // Row Level Security also lets an instructor read other people's published courses, so filter here.
    let query = supabase().from('academy_courses').select(COURSE_EDIT).order('position').order('created_at')
    if (!isAdmin(me)) query = query.eq('instructor_id', me.id)
    const { data, error } = await query
    check(error)
    const courses = (data as unknown as CourseEditRow[]).map(toEditable)
    const covers = await fetchCovers('academy_courses', courses.map((c) => c.id))
    return courses.map((c) => withCover(c, covers))
  },

  async saveCourse(input) {
    const me = requireEditor()
    if (input.id && !UUID.test(input.id)) throw new AcademyError('not-found')
    if (checkCourse(input)) throw new AcademyError('invalid')
    const fields = {
      slug: input.slug.trim(),
      title_tr: input.title.tr.trim(),
      title_en: input.title.en.trim(),
      summary_tr: input.summary.tr.trim(),
      summary_en: input.summary.en.trim(),
      level: input.level,
      published: input.published,
      position: input.position
    }
    const table = supabase().from('academy_courses')
    let row: CourseEditRow | null
    if (input.id) {
      const res = await table.update(fields).eq('id', input.id).select(COURSE_EDIT).maybeSingle()
      checkWrite(res.error, 'slug-taken')
      row = res.data as unknown as CourseEditRow | null
      // Row Level Security hides rows from a role that may not change them: nothing came back.
      if (!row) throw new AcademyError('not-found')
    } else {
      const res = await table.insert({ ...fields, instructor_id: me.id }).select(COURSE_EDIT).single()
      checkWrite(res.error, 'slug-taken')
      row = res.data as unknown as CourseEditRow
    }
    // The cover is a separate write: without the column the rest of the course is saved all the same.
    const cover = (input.cover ?? '').trim()
    const coverRes = await writeCover('academy_courses', row.id, cover)
    checkWrite(coverRes.error, 'slug-taken')
    emit()
    return {
      ...toEditable(row),
      ...(cover && !coverRes.unsaved ? { cover } : {}),
      ...(coverRes.unsaved ? { coverUnsaved: true } : {})
    }
  },

  async deleteCourse(id) {
    requireEditor()
    if (!UUID.test(id)) throw new AcademyError('not-found')
    const { data, error } = await supabase().from('academy_courses').delete().eq('id', id).select('id')
    check(error)
    if (!data?.length) throw new AcademyError('not-found')
    emit()
  },

  async editableLessons(courseId) {
    requireEditor()
    if (!UUID.test(courseId)) throw new AcademyError('not-found')
    const sb = supabase()
    const { data, error } = await sb.from('academy_lessons').select(LESSON).eq('course_id', courseId).order('position')
    check(error)
    const rows = data as LessonRow[]
    if (rows.length === 0) return []
    // The editor may read the questions table; the answers stay unread here, only the lesson ids.
    const quizzes = await sb
      .from('academy_quiz_questions')
      .select('lesson_id')
      .in(
        'lesson_id',
        rows.map((r) => r.id)
      )
    check(quizzes.error)
    const withQuiz = new Set((quizzes.data as Array<{ lesson_id: string }>).map((q) => q.lesson_id))
    const covers = await fetchCovers('academy_lessons', rows.map((r) => r.id))
    return rows.map((r) => withCover(toSummary(r, withQuiz.has(r.id)), covers))
  },

  lessonForEdit: (id) => lessonForEdit(id),

  async saveLesson(input) {
    requireEditor()
    if (!UUID.test(input.courseId) || (input.id && !UUID.test(input.id))) throw new AcademyError('not-found')
    if (checkLesson(input)) throw new AcademyError('invalid')
    const sb = supabase()
    const fields = {
      title_tr: input.title.tr.trim(),
      title_en: input.title.en.trim(),
      body_tr: input.body.tr.trim(),
      body_en: input.body.en.trim(),
      minutes: input.minutes
    }

    let lessonId: string
    if (input.id) {
      const res = await sb.from('academy_lessons').update(fields).eq('id', input.id).eq('course_id', input.courseId).select('id').maybeSingle()
      checkWrite(res.error, 'conflict')
      if (!res.data) throw new AcademyError('not-found')
      lessonId = input.id
    } else {
      // A new lesson goes last. Two editors adding at once would collide on the position: 'conflict'.
      const last = await sb
        .from('academy_lessons')
        .select('position')
        .eq('course_id', input.courseId)
        .order('position', { ascending: false })
        .limit(1)
        .maybeSingle()
      check(last.error)
      const position = ((last.data as { position: number } | null)?.position ?? 0) + 1
      const res = await sb
        .from('academy_lessons')
        .insert({ ...fields, course_id: input.courseId, position })
        .select('id')
        .single()
      checkWrite(res.error, 'conflict')
      lessonId = (res.data as { id: string }).id
    }

    let coverUnsaved = false
    try {
      const coverRes = await writeCover('academy_lessons', lessonId, (input.cover ?? '').trim())
      checkWrite(coverRes.error, 'conflict')
      coverUnsaved = coverRes.unsaved
      await replaceQuiz(lessonId, input.quiz)
    } catch (err) {
      // Do not leave a half-saved new lesson behind: the form would add a second one on retry.
      if (!input.id) await sb.from('academy_lessons').delete().eq('id', lessonId)
      throw err
    }
    const saved = await lessonForEdit(lessonId)
    emit()
    return coverUnsaved ? { ...saved, coverUnsaved } : saved
  },

  async deleteLesson(id) {
    requireEditor()
    if (!UUID.test(id)) throw new AcademyError('not-found')
    const sb = supabase()
    const courseId = await courseOf(id)
    const { data, error } = await sb.from('academy_lessons').delete().eq('id', id).select('id')
    check(error)
    if (!data?.length) throw new AcademyError('not-found')
    // Close the gap in the numbering. If this fails the lesson is gone anyway; a gap only looks odd.
    try {
      const rest = await sb.from('academy_lessons').select('id').eq('course_id', courseId).order('position')
      if (!rest.error) await applyOrder(courseId, (rest.data as Array<{ id: string }>).map((l) => l.id))
    } catch {
      // Left as is.
    }
    emit()
  },

  async reorderLessons(courseId, lessonIds) {
    requireEditor()
    if (!UUID.test(courseId) || !lessonIds.every((id) => UUID.test(id))) throw new AcademyError('not-found')
    await applyOrder(courseId, lessonIds)
    emit()
  },

  subscribe(fn) {
    listeners.add(fn)
    // Signing in or out changes whose progress is shown.
    const stopForum = forumApi.subscribe(fn)
    return () => {
      listeners.delete(fn)
      stopForum()
    }
  }
}
