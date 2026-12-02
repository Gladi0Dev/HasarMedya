import { local } from '../../lib/storage'
import { forumApi } from '../forum/api'
import { type Profile, isAdmin } from '../forum/types'
import type { AcademyApi } from './api'
import { SEED_COURSES, SEED_LESSONS, seedAnswers } from './seed'
import {
  AcademyError,
  type ApplicationInput,
  type ApplicationStatus,
  type Course,
  type CourseDetail,
  type EditableCourse,
  type InstructorApplication,
  type Lesson,
  type LessonEdit,
  type LessonSummary,
  type Progress,
  APPLICATION_LIMITS,
  QUIZ_PASS_RATIO,
  type QuizResult,
  checkApplication,
  checkCourse,
  checkLesson
} from './types'

// Demo data layer: the sample course comes from seed.ts and progress is kept
// in this browser, per signed-in forum member. Grading runs here, which is
// fine for a demo; the live site grades on the server (supabase/academy.sql).
//
// Editing: until the first edit everything is read from seed.ts. The first write
// copies the seed into storage (DATA_KEY) and from then on storage is the truth,
// so the sample course can be edited or deleted like any other.

interface Done {
  at: string
  score?: number
  total?: number
}

/** user id -> lesson id -> completion. */
type Store = Record<string, Record<string, Done>>

const KEY = 'academy-progress'
const APPLICATIONS_KEY = 'academy-applications'
const DATA_KEY = 'academy-content'
const listeners = new Set<() => void>()

function load(): Store {
  const saved = local.get<Store | null>(KEY, null)
  return saved && typeof saved === 'object' ? saved : {}
}

function emit() {
  listeners.forEach((fn) => fn())
}

function loadApplications(): InstructorApplication[] {
  const saved = local.get<InstructorApplication[] | null>(APPLICATIONS_KEY, null)
  return Array.isArray(saved) ? saved : []
}

function saveApplications(list: InstructorApplication[]) {
  local.set(APPLICATIONS_KEY, list)
}

/** The Academy's content: courses, lessons and the answer key (kept apart from the questions). */
interface Data {
  courses: EditableCourse[]
  lessons: Lesson[]
  answers: Record<string, number[]>
}

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function seedData(): Data {
  return {
    courses: clone(SEED_COURSES).map((c, i) => ({ ...c, published: true, position: i })),
    lessons: clone(SEED_LESSONS),
    answers: clone(seedAnswers)
  }
}

function loadData(): Data {
  const saved = local.get<Data | null>(DATA_KEY, null)
  const ok = saved && Array.isArray(saved.courses) && Array.isArray(saved.lessons) && saved.answers && typeof saved.answers === 'object'
  return ok ? saved : seedData()
}

function saveData(data: Data) {
  local.set(DATA_KEY, data)
}

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

/** A copy of the course with its counts taken from its lessons. */
function toCourse(course: EditableCourse, lessons: Lesson[]): EditableCourse {
  const own = lessons.filter((l) => l.courseId === course.id)
  return {
    ...course,
    title: { ...course.title },
    summary: { ...course.summary },
    instructor: { ...course.instructor },
    lessonCount: own.length,
    minutes: own.reduce((sum, l) => sum + l.minutes, 0)
  }
}

function summary(lesson: Lesson): LessonSummary {
  return {
    id: lesson.id,
    courseId: lesson.courseId,
    order: lesson.order,
    title: lesson.title,
    minutes: lesson.minutes,
    hasQuiz: lesson.quiz.length > 0,
    ...(lesson.cover ? { cover: lesson.cover } : {})
  }
}

function lessonsOf(data: Data, courseId: string): Lesson[] {
  return data.lessons.filter((l) => l.courseId === courseId).sort((a, b) => a.order - b.order)
}

function progressFor(userId: string | null, courseId: string): Progress {
  if (!userId) return { courseId, completedLessons: [] }
  const done = load()[userId] ?? {}
  return {
    courseId,
    completedLessons: lessonsOf(loadData(), courseId)
      .filter((l) => done[l.id])
      .map((l) => l.id)
  }
}

function requireUser(): string {
  const id = forumApi.session()?.id
  if (!id) throw new AcademyError('sign-in')
  return id
}

function markDone(userId: string, lessonId: string, extra: Omit<Done, 'at'> = {}) {
  const store = load()
  const mine = (store[userId] ??= {})
  // Finishing twice keeps one entry; a later pass only refreshes the score.
  mine[lessonId] = { ...mine[lessonId], ...extra, at: mine[lessonId]?.at ?? new Date().toISOString() }
  local.set(KEY, store)
}

// The seed instructor has no forum profile, so the demo gives her a default background.
// If the signed-in member is the instructor, their own choice wins.
const DEMO_BANNERS: Record<string, string> = { ilke: 'studio' }

function withBanner<T extends Course>(course: T): T {
  const me = forumApi.session()
  const id = course.instructor.id
  const banner = me && me.id === id ? me.banner : DEMO_BANNERS[id]
  return { ...course, instructor: banner ? { ...course.instructor, banner } : { ...course.instructor } }
}

// ---------- Editing helpers ----------

/** The signed-in member, if they may edit courses at all (an admin or an instructor). */
function requireEditor(): Profile {
  const me = forumApi.session()
  if (!me) throw new AcademyError('sign-in')
  if (!isAdmin(me) && me.role !== 'instructor') throw new AcademyError('forbidden')
  return me
}

const canEdit = (me: Profile, course: EditableCourse) => isAdmin(me) || course.instructor.id === me.id

function requireCourse(data: Data, me: Profile, courseId: string): EditableCourse {
  const course = data.courses.find((c) => c.id === courseId)
  if (!course) throw new AcademyError('not-found')
  if (!canEdit(me, course)) throw new AcademyError('forbidden')
  return course
}

function lessonEdit(data: Data, lesson: Lesson): LessonEdit {
  const key = data.answers[lesson.id] ?? []
  return {
    id: lesson.id,
    courseId: lesson.courseId,
    order: lesson.order,
    title: { ...lesson.title },
    minutes: lesson.minutes,
    body: { ...lesson.body },
    ...(lesson.cover ? { cover: lesson.cover } : {}),
    quiz: lesson.quiz.map((q, i) => ({
      prompt: { ...q.prompt },
      options: q.options.map((o) => ({ ...o })),
      correct: key[i] ?? 0
    }))
  }
}

/** Numbers the lessons 1..n in the given order. */
function renumber(ordered: Lesson[]) {
  ordered.forEach((l, i) => {
    l.order = i + 1
  })
}

export const localAcademyApi: AcademyApi = {
  mode: 'demo',

  async courses(): Promise<Course[]> {
    const data = loadData()
    return data.courses
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => c.published)
      .sort((a, b) => a.c.position - b.c.position || a.i - b.i)
      .map(({ c }) => toCourse(c, data.lessons))
  },

  async course(slug): Promise<CourseDetail | null> {
    const data = loadData()
    const course = data.courses.find((c) => c.slug === slug && c.published)
    if (!course) return null
    return { course: withBanner(toCourse(course, data.lessons)), lessons: lessonsOf(data, course.id).map(summary) }
  },

  async lesson(id): Promise<Lesson | null> {
    const data = loadData()
    const lesson = data.lessons.find((l) => l.id === id)
    // Like the live site: a draft course is not shown to visitors.
    if (!lesson || !data.courses.find((c) => c.id === lesson.courseId)?.published) return null
    return { ...lesson, quiz: lesson.quiz.map((q) => ({ ...q })) }
  },

  async progress(courseId) {
    return progressFor(forumApi.session()?.id ?? null, courseId)
  },

  async completeLesson(lessonId) {
    const userId = requireUser()
    const lesson = loadData().lessons.find((l) => l.id === lessonId)
    if (!lesson) throw new AcademyError('not-found')
    if (lesson.quiz.length > 0) throw new AcademyError('quiz-required')
    markDone(userId, lessonId)
    emit()
    return progressFor(userId, lesson.courseId)
  },

  async submitQuiz(lessonId, answers): Promise<QuizResult> {
    const userId = requireUser()
    const data = loadData()
    const lesson = data.lessons.find((l) => l.id === lessonId)
    if (!lesson) throw new AcademyError('not-found')
    const key = data.answers[lessonId]
    const total = lesson.quiz.length
    if (!key || total === 0 || answers.length !== total) throw new AcademyError('invalid')
    const fits = answers.every((a, i) => Number.isInteger(a) && a >= 0 && a < lesson.quiz[i].options.length)
    if (!fits) throw new AcademyError('invalid')

    const correct = answers.map((a, i) => a === key[i])
    const score = correct.filter(Boolean).length
    const passed = score / total >= QUIZ_PASS_RATIO
    if (passed) {
      markDone(userId, lessonId, { score, total })
      emit()
    }
    return { correct, score, total, passed, progress: progressFor(userId, lesson.courseId) }
  },

  async myApplication() {
    const id = forumApi.session()?.id
    if (!id) return null
    // Newest first: a member can have several over time, but only the latest matters.
    return loadApplications().filter((a) => a.userId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null
  },

  async apply(input: ApplicationInput) {
    const me = forumApi.session()
    if (!me) throw new AcademyError('sign-in')
    if (me.role === 'instructor' || me.role === 'admin') throw new AcademyError('already-instructor')
    const list = loadApplications()
    if (list.some((a) => a.userId === me.id && a.status === 'pending')) throw new AcademyError('already-pending')
    if (checkApplication(input)) throw new AcademyError('invalid')

    const application: InstructorApplication = {
      id: `app-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      userId: me.id,
      applicant: { id: me.id, name: me.displayName || me.username },
      field: input.field.trim(),
      pitch: input.pitch.trim(),
      link: input.link?.trim() || null,
      status: 'pending',
      note: null,
      createdAt: new Date().toISOString(),
      decidedAt: null
    }
    saveApplications([...list, application])
    emit()
    return application
  },

  async applications(status?: ApplicationStatus | 'decided') {
    // The demo has nothing to protect: like the rest of the demo admin panel, anyone may use this
    // (AdminPage shows every tab in local mode). The live site checks is_admin() in the database.
    const all = loadApplications()
    if (status === 'pending') {
      return all.filter((a) => a.status === 'pending').sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    }
    if (status === 'decided') {
      return all
        .filter((a) => a.status !== 'pending')
        .sort((a, b) => (b.decidedAt ?? '').localeCompare(a.decidedAt ?? ''))
        .slice(0, 50)
    }
    return all
      .filter((a) => !status || a.status === status)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 200)
  },

  async decideApplication(id, approve, note) {
    const list = loadApplications()
    const found = list.find((a) => a.id === id)
    if (!found) throw new AcademyError('not-found')
    if (found.status !== 'pending') throw new AcademyError('already-decided')
    const reason = note?.trim() ?? ''
    if (reason.length > APPLICATION_LIMITS.noteMax) throw new AcademyError('invalid')

    if (approve) {
      // Only a plain member becomes an instructor; a moderator or admin keeps their role.
      // The demo forum lets setRole through without checks, so the role really changes here.
      const member = (await forumApi.members()).find((p) => p.id === found.userId)
      if (member?.role === 'member') await forumApi.setRole(member.id, 'instructor')
    }
    const decided: InstructorApplication = {
      ...found,
      status: approve ? 'approved' : 'rejected',
      note: approve ? null : reason || null,
      decidedAt: new Date().toISOString()
    }
    saveApplications(list.map((a) => (a.id === id ? decided : a)))
    emit()
  },

  async editableCourses() {
    const me = requireEditor()
    const data = loadData()
    return data.courses
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => canEdit(me, c))
      .sort((a, b) => a.c.position - b.c.position || a.i - b.i)
      .map(({ c }) => withBanner(toCourse(c, data.lessons)))
  },

  async saveCourse(input) {
    const me = requireEditor()
    const data = loadData()
    const existing = input.id ? requireCourse(data, me, input.id) : null
    if (checkCourse(input)) throw new AcademyError('invalid')
    const slug = input.slug.trim()
    if (data.courses.some((c) => c.slug === slug && c.id !== existing?.id)) throw new AcademyError('slug-taken')

    const fields = {
      slug,
      title: { tr: input.title.tr.trim(), en: input.title.en.trim() },
      summary: { tr: input.summary.tr.trim(), en: input.summary.en.trim() },
      level: input.level,
      published: input.published,
      position: input.position
    }
    const cover = (input.cover ?? '').trim()
    let saved: EditableCourse
    if (existing) {
      Object.assign(existing, fields)
      if (cover) existing.cover = cover
      else delete existing.cover
      saved = existing
    } else {
      saved = {
        id: newId('course'),
        ...fields,
        instructor: { id: me.id, name: me.displayName || me.username },
        lessonCount: 0,
        minutes: 0,
        ...(cover ? { cover } : {})
      }
      data.courses.push(saved)
    }
    saveData(data)
    emit()
    return withBanner(toCourse(saved, data.lessons))
  },

  async deleteCourse(id) {
    const me = requireEditor()
    const data = loadData()
    requireCourse(data, me, id)
    for (const l of data.lessons.filter((x) => x.courseId === id)) delete data.answers[l.id]
    data.lessons = data.lessons.filter((l) => l.courseId !== id)
    data.courses = data.courses.filter((c) => c.id !== id)
    saveData(data)
    emit()
  },

  async editableLessons(courseId) {
    const me = requireEditor()
    const data = loadData()
    requireCourse(data, me, courseId)
    return lessonsOf(data, courseId).map(summary)
  },

  async lessonForEdit(id) {
    const me = requireEditor()
    const data = loadData()
    const lesson = data.lessons.find((l) => l.id === id)
    if (!lesson) throw new AcademyError('not-found')
    requireCourse(data, me, lesson.courseId)
    return lessonEdit(data, lesson)
  },

  async saveLesson(input) {
    const me = requireEditor()
    const data = loadData()
    requireCourse(data, me, input.courseId)
    const existing = input.id ? data.lessons.find((l) => l.id === input.id) : undefined
    if (input.id && (!existing || existing.courseId !== input.courseId)) throw new AcademyError('not-found')
    if (checkLesson(input)) throw new AcademyError('invalid')

    const lesson: Lesson = existing ?? {
      id: newId('lesson'),
      courseId: input.courseId,
      order: Math.max(0, ...lessonsOf(data, input.courseId).map((l) => l.order)) + 1,
      title: { tr: '', en: '' },
      minutes: input.minutes,
      hasQuiz: false,
      body: { tr: '', en: '' },
      quiz: []
    }
    lesson.title = { tr: input.title.tr.trim(), en: input.title.en.trim() }
    lesson.body = { tr: input.body.tr.trim(), en: input.body.en.trim() }
    lesson.minutes = input.minutes
    const lessonCover = (input.cover ?? '').trim()
    if (lessonCover) lesson.cover = lessonCover
    else delete lesson.cover
    // Questions keep their ids by position, as on the live site.
    const old = lesson.quiz
    lesson.quiz = input.quiz.map((q, i) => ({
      id: old[i]?.id ?? newId('q'),
      prompt: { tr: q.prompt.tr.trim(), en: q.prompt.en.trim() },
      options: q.options.map((o) => ({ tr: o.tr.trim(), en: o.en.trim() }))
    }))
    lesson.hasQuiz = lesson.quiz.length > 0
    data.answers[lesson.id] = input.quiz.map((q) => q.correct)
    if (!existing) data.lessons.push(lesson)
    saveData(data)
    emit()
    return lessonEdit(data, lesson)
  },

  async deleteLesson(id) {
    const me = requireEditor()
    const data = loadData()
    const lesson = data.lessons.find((l) => l.id === id)
    if (!lesson) throw new AcademyError('not-found')
    requireCourse(data, me, lesson.courseId)
    data.lessons = data.lessons.filter((l) => l.id !== id)
    delete data.answers[id]
    // The lessons after it move up, so the numbering has no gap.
    renumber(lessonsOf(data, lesson.courseId))
    saveData(data)
    emit()
  },

  async reorderLessons(courseId, lessonIds) {
    const me = requireEditor()
    const data = loadData()
    requireCourse(data, me, courseId)
    const own = lessonsOf(data, courseId)
    const same = lessonIds.length === own.length && new Set(lessonIds).size === own.length && own.every((l) => lessonIds.includes(l.id))
    if (!same) throw new AcademyError('invalid')
    renumber(lessonIds.map((id) => own.find((l) => l.id === id) as Lesson))
    saveData(data)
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
