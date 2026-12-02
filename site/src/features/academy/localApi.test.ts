import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installMemoryStorage } from '../../test-support/browserStubs'

// A fake forum session; `null` means signed out. forum/api is mocked so the real module
// (and the Supabase client behind it) is never loaded.
interface FakeUser {
  id: string
  username: string
  displayName: string
  role: 'member' | 'instructor' | 'admin'
}
const state = vi.hoisted(() => ({ user: null as FakeUser | null }))
vi.mock('../forum/api', () => ({
  forumApi: { session: () => state.user, subscribe: () => () => {}, members: async () => [], setRole: async () => {} }
}))

import { localAcademyApi as api } from './localApi'
import { SEED_COURSE_ID, seedAnswers } from './seed'
import { AcademyError, type CourseInput, type LessonInput, type QuestionInput } from './types'

const storage = installMemoryStorage()

const member = (id = 'user-1'): FakeUser => ({ id, username: id, displayName: id, role: 'member' })
const application = { field: 'Voice acting', pitch: 'I would like to teach a short course on this. '.repeat(2) }

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p
  } catch (e) {
    if (e instanceof AcademyError) return e.code
    throw e
  }
  return 'no-error'
}

beforeEach(() => {
  storage.clear()
  state.user = member()
})

describe('quizzes and progress', () => {
  it('writes no progress for a failing quiz', async () => {
    const wrong = seedAnswers['lesson-mic'].map((a) => (a + 1) % 3)
    const r = await api.submitQuiz('lesson-mic', wrong)
    expect(r.passed).toBe(false)
    expect(r.score).toBe(0)
    expect(r.progress.completedLessons).toEqual([])
    expect((await api.progress(SEED_COURSE_ID)).completedLessons).toEqual([])
  })

  it('fails at 2 of 3 right (below the 70% pass ratio)', async () => {
    const answers = [...seedAnswers['lesson-mic']]
    answers[0] = (answers[0] + 1) % 3
    const r = await api.submitQuiz('lesson-mic', answers)
    expect(r.score).toBe(2)
    expect(r.passed).toBe(false)
    expect(r.correct).toEqual([false, true, true])
    expect(r.progress.completedLessons).toEqual([])
  })

  it('writes progress for a passing quiz', async () => {
    const r = await api.submitQuiz('lesson-mic', seedAnswers['lesson-mic'])
    expect(r.passed).toBe(true)
    expect(r.score).toBe(r.total)
    expect(r.progress.completedLessons).toEqual(['lesson-mic'])
    expect((await api.progress(SEED_COURSE_ID)).completedLessons).toEqual(['lesson-mic'])
  })

  it('keeps progress per member', async () => {
    await api.submitQuiz('lesson-mic', seedAnswers['lesson-mic'])
    state.user = member('user-2')
    expect((await api.progress(SEED_COURSE_ID)).completedLessons).toEqual([])
  })

  it('rejects answers with the wrong count or an out-of-range option', async () => {
    expect(await codeOf(api.submitQuiz('lesson-mic', [0]))).toBe('invalid')
    expect(await codeOf(api.submitQuiz('lesson-mic', [0, 1, 99]))).toBe('invalid')
    expect(await codeOf(api.submitQuiz('lesson-mic', [0, 1, -1]))).toBe('invalid')
    expect(await codeOf(api.submitQuiz('lesson-mic', [0, 1, 1.5]))).toBe('invalid')
  })

  it('rejects a quiz for a lesson without one, and for an unknown lesson', async () => {
    expect(await codeOf(api.submitQuiz('lesson-room', []))).toBe('invalid')
    expect(await codeOf(api.submitQuiz('nope', []))).toBe('not-found')
  })

  it('needs a signed-in member', async () => {
    state.user = null
    expect(await codeOf(api.submitQuiz('lesson-mic', seedAnswers['lesson-mic']))).toBe('sign-in')
    expect(await codeOf(api.completeLesson('lesson-room'))).toBe('sign-in')
  })
})

describe('completeLesson', () => {
  it('throws quiz-required for a lesson with a quiz', async () => {
    expect(await codeOf(api.completeLesson('lesson-mic'))).toBe('quiz-required')
    expect((await api.progress(SEED_COURSE_ID)).completedLessons).toEqual([])
  })

  it('completes a lesson without a quiz, once', async () => {
    const p = await api.completeLesson('lesson-room')
    expect(p.completedLessons).toEqual(['lesson-room'])
    expect((await api.completeLesson('lesson-room')).completedLessons).toEqual(['lesson-room'])
  })

  it('throws not-found for an unknown lesson', async () => {
    expect(await codeOf(api.completeLesson('nope'))).toBe('not-found')
  })
})

describe('instructor applications', () => {
  it('allows only one pending application per member', async () => {
    const first = await api.apply(application)
    expect(first.status).toBe('pending')
    expect(await codeOf(api.apply(application))).toBe('already-pending')
    expect(await api.applications('pending')).toHaveLength(1)
  })

  it('lets another member apply meanwhile', async () => {
    await api.apply(application)
    state.user = member('user-2')
    expect((await api.apply(application)).userId).toBe('user-2')
  })

  it('allows a new application after the first was decided', async () => {
    // Fake only the clock: myApplication sorts by createdAt, and two calls in one millisecond tie.
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date('2030-01-01T10:00:00Z'))
      const first = await api.apply(application)
      await api.decideApplication(first.id, false, 'not yet')
      vi.setSystemTime(new Date('2030-01-02T10:00:00Z'))
      const second = await api.apply(application)
      expect(second.status).toBe('pending')
      expect((await api.myApplication())?.id).toBe(second.id)
    } finally {
      vi.useRealTimers()
    }
  })

  it('rejects an invalid application and instructors', async () => {
    expect(await codeOf(api.apply({ field: 'x', pitch: 'short' }))).toBe('invalid')
    state.user = { ...member(), role: 'instructor' }
    expect(await codeOf(api.apply(application))).toBe('already-instructor')
    state.user = null
    expect(await codeOf(api.apply(application))).toBe('sign-in')
  })

  it('refuses to decide an application twice', async () => {
    const a = await api.apply(application)
    await api.decideApplication(a.id, false)
    expect(await codeOf(api.decideApplication(a.id, true))).toBe('already-decided')
    expect(await codeOf(api.decideApplication('missing', true))).toBe('not-found')
  })
})

// ---------- Editing ----------

const admin = (id = 'admin-1'): FakeUser => ({ id, username: id, displayName: id, role: 'admin' })
const instructor = (id = 'teacher-1'): FakeUser => ({ id, username: id, displayName: id, role: 'instructor' })

const courseInput = (over: Partial<CourseInput> = {}): CourseInput => ({
  slug: 'new-course',
  title: { tr: 'Yeni kurs', en: 'New course' },
  summary: { tr: 'Özet', en: 'Summary' },
  level: 'beginner',
  published: true,
  position: 5,
  ...over
})

const question = (correct = 1): QuestionInput => ({
  prompt: { tr: 'Hangisi?', en: 'Which one?' },
  options: [
    { tr: 'Bir', en: 'One' },
    { tr: 'İki', en: 'Two' },
    { tr: 'Üç', en: 'Three' }
  ],
  correct
})

const lessonInput = (courseId: string, over: Partial<LessonInput> = {}): LessonInput => ({
  courseId,
  title: { tr: 'Ders', en: 'Lesson' },
  body: { tr: 'Gövde', en: 'Body' },
  minutes: 4,
  quiz: [],
  ...over
})

describe('editing: permissions', () => {
  it('refuses members, and asks signed-out visitors to sign in', async () => {
    expect(await codeOf(api.editableCourses())).toBe('forbidden')
    expect(await codeOf(api.saveCourse(courseInput()))).toBe('forbidden')
    expect(await codeOf(api.deleteCourse(SEED_COURSE_ID))).toBe('forbidden')
    expect(await codeOf(api.lessonForEdit('lesson-mic'))).toBe('forbidden')
    expect(await codeOf(api.saveLesson(lessonInput(SEED_COURSE_ID)))).toBe('forbidden')
    expect(await codeOf(api.reorderLessons(SEED_COURSE_ID, []))).toBe('forbidden')
    state.user = null
    expect(await codeOf(api.saveCourse(courseInput()))).toBe('sign-in')
  })

  it('lets an instructor edit only their own courses', async () => {
    state.user = instructor('teacher-1')
    const mine = await api.saveCourse(courseInput({ slug: 'mine' }))
    state.user = instructor('teacher-2')
    expect(await api.editableCourses()).toEqual([])
    expect(await codeOf(api.saveCourse({ ...courseInput({ slug: 'mine' }), id: mine.id }))).toBe('forbidden')
    expect(await codeOf(api.deleteCourse(mine.id))).toBe('forbidden')
    expect(await codeOf(api.saveLesson(lessonInput(mine.id)))).toBe('forbidden')
    // The sample course belongs to nobody who is signed in here, so only admins may touch it.
    expect(await codeOf(api.deleteCourse(SEED_COURSE_ID))).toBe('forbidden')
    state.user = instructor('teacher-1')
    expect((await api.editableCourses()).map((c) => c.id)).toEqual([mine.id])
    expect((await api.saveCourse({ ...courseInput({ slug: 'mine', position: 9 }), id: mine.id })).position).toBe(9)
  })

  it('lets an admin edit every course', async () => {
    state.user = instructor('teacher-1')
    const theirs = await api.saveCourse(courseInput({ slug: 'theirs' }))
    state.user = admin()
    const ids = (await api.editableCourses()).map((c) => c.id)
    expect(ids).toContain(theirs.id)
    expect(ids).toContain(SEED_COURSE_ID)
    const renamed = await api.saveCourse({ ...courseInput({ slug: 'theirs' }), id: theirs.id, title: { tr: 'Başka', en: 'Other' } })
    // The owner stays the instructor, not the admin who edited.
    expect(renamed.instructor.id).toBe('teacher-1')
  })
})

describe('editing: courses', () => {
  beforeEach(() => {
    state.user = admin()
  })

  it('creates, updates and deletes a course', async () => {
    const created = await api.saveCourse(courseInput())
    expect(created.instructor.id).toBe('admin-1')
    expect(created.lessonCount).toBe(0)
    expect((await api.editableCourses()).map((c) => c.slug)).toContain('new-course')

    const updated = await api.saveCourse({ ...courseInput({ title: { tr: 'Güncel', en: 'Updated' }, level: 'advanced' }), id: created.id })
    expect(updated.id).toBe(created.id)
    expect(updated.title.en).toBe('Updated')
    expect(updated.level).toBe('advanced')

    await api.deleteCourse(created.id)
    expect((await api.editableCourses()).map((c) => c.id)).not.toContain(created.id)
    expect(await codeOf(api.deleteCourse(created.id))).toBe('not-found')
  })

  it('rejects invalid input and a taken slug', async () => {
    expect(await codeOf(api.saveCourse(courseInput({ slug: 'Bad Slug' })))).toBe('invalid')
    await api.saveCourse(courseInput({ slug: 'taken' }))
    expect(await codeOf(api.saveCourse(courseInput({ slug: 'taken' })))).toBe('slug-taken')
    // The sample course's own address is taken too.
    expect(await codeOf(api.saveCourse(courseInput({ slug: 'home-studio-voice' })))).toBe('slug-taken')
    // Saving a course with its own slug is fine.
    const mine = await api.saveCourse(courseInput({ slug: 'mine' }))
    expect((await api.saveCourse({ ...courseInput({ slug: 'mine' }), id: mine.id })).slug).toBe('mine')
    expect(await codeOf(api.saveCourse({ ...courseInput(), id: 'missing' }))).toBe('not-found')
  })

  it('keeps a draft out of the visitors catalogue until it is published', async () => {
    const draft = await api.saveCourse(courseInput({ slug: 'draft-one', published: false }))
    state.user = member()
    expect((await api.courses()).map((c) => c.slug)).not.toContain('draft-one')
    expect(await api.course('draft-one')).toBeNull()
    state.user = admin()
    expect((await api.editableCourses()).find((c) => c.id === draft.id)?.published).toBe(false)
    await api.saveCourse({ ...courseInput({ slug: 'draft-one', published: true }), id: draft.id })
    state.user = member()
    expect((await api.courses()).map((c) => c.slug)).toContain('draft-one')
  })

  it('orders the catalogue by position', async () => {
    await api.saveCourse(courseInput({ slug: 'first-one', position: 0 }))
    await api.saveCourse(courseInput({ slug: 'last-one', position: 50 }))
    await api.saveCourse(courseInput({ slug: 'mid-one', position: 20 }))
    state.user = member()
    const slugs = (await api.courses()).map((c) => c.slug)
    expect(slugs.indexOf('mid-one')).toBeLessThan(slugs.indexOf('last-one'))
    expect(slugs.indexOf('first-one')).toBeLessThan(slugs.indexOf('mid-one'))
  })

  it('edits the sample course too, copying it into storage on the first edit', async () => {
    expect((await api.courses()).map((c) => c.id)).toEqual([SEED_COURSE_ID])
    await api.saveCourse({ ...courseInput({ slug: 'home-studio-voice', title: { tr: 'Yeni ad', en: 'New name' } }), id: SEED_COURSE_ID })
    const [c] = await api.courses()
    expect(c.title.en).toBe('New name')
    expect(c.lessonCount).toBe(4)
    expect((await api.lesson('lesson-mic'))?.quiz).toHaveLength(3)
    await api.deleteCourse(SEED_COURSE_ID)
    expect(await api.courses()).toEqual([])
    expect(await api.lesson('lesson-mic')).toBeNull()
  })

  it('removes a deleted course with its lessons', async () => {
    const c = await api.saveCourse(courseInput())
    const l = await api.saveLesson(lessonInput(c.id))
    await api.deleteCourse(c.id)
    expect(await codeOf(api.lessonForEdit(l.id))).toBe('not-found')
  })
})

describe('editing: lessons and quizzes', () => {
  let courseId: string
  beforeEach(async () => {
    state.user = admin()
    courseId = (await api.saveCourse(courseInput())).id
  })

  it('adds lessons at the end and counts them', async () => {
    const one = await api.saveLesson(lessonInput(courseId, { title: { tr: 'Bir', en: 'One' }, minutes: 3 }))
    const two = await api.saveLesson(lessonInput(courseId, { title: { tr: 'İki', en: 'Two' }, minutes: 7 }))
    expect([one.order, two.order]).toEqual([1, 2])
    expect((await api.editableLessons(courseId)).map((l) => l.id)).toEqual([one.id, two.id])
    const course = (await api.editableCourses()).find((c) => c.id === courseId)
    expect(course?.lessonCount).toBe(2)
    expect(course?.minutes).toBe(10)
  })

  it('updates a lesson and rejects a bad one', async () => {
    const l = await api.saveLesson(lessonInput(courseId))
    const next = await api.saveLesson({ ...lessonInput(courseId), id: l.id, title: { tr: 'Yeni', en: 'Renamed' }, minutes: 9 })
    expect(next.id).toBe(l.id)
    expect(next.title.en).toBe('Renamed')
    expect(next.minutes).toBe(9)
    expect(await codeOf(api.saveLesson(lessonInput(courseId, { minutes: 0 })))).toBe('invalid')
    expect(await codeOf(api.saveLesson(lessonInput(courseId, { quiz: [question(7)] })))).toBe('invalid')
    expect(await codeOf(api.saveLesson({ ...lessonInput(courseId), id: 'missing' }))).toBe('not-found')
    expect(await codeOf(api.saveLesson(lessonInput('missing')))).toBe('not-found')
    // A lesson cannot be moved to another course by naming a different one.
    expect(await codeOf(api.saveLesson({ ...lessonInput(SEED_COURSE_ID), id: l.id }))).toBe('not-found')
  })

  it('reorders lessons and rejects a list that is not a permutation', async () => {
    const a = await api.saveLesson(lessonInput(courseId, { title: { tr: 'Aa', en: 'Aa' } }))
    const b = await api.saveLesson(lessonInput(courseId, { title: { tr: 'Bb', en: 'Bb' } }))
    const c = await api.saveLesson(lessonInput(courseId, { title: { tr: 'Cc', en: 'Cc' } }))
    await api.reorderLessons(courseId, [c.id, a.id, b.id])
    const list = await api.editableLessons(courseId)
    expect(list.map((l) => l.id)).toEqual([c.id, a.id, b.id])
    expect(list.map((l) => l.order)).toEqual([1, 2, 3])
    expect(await codeOf(api.reorderLessons(courseId, [a.id, b.id]))).toBe('invalid')
    expect(await codeOf(api.reorderLessons(courseId, [a.id, a.id, b.id]))).toBe('invalid')
    expect(await codeOf(api.reorderLessons(courseId, [a.id, b.id, 'other']))).toBe('invalid')
  })

  it('deletes a lesson and closes the gap in the numbering', async () => {
    const a = await api.saveLesson(lessonInput(courseId))
    const b = await api.saveLesson(lessonInput(courseId))
    const c = await api.saveLesson(lessonInput(courseId))
    await api.deleteLesson(b.id)
    expect((await api.editableLessons(courseId)).map((l) => [l.id, l.order])).toEqual([
      [a.id, 1],
      [c.id, 2]
    ])
    expect(await codeOf(api.deleteLesson(b.id))).toBe('not-found')
  })

  it('saves a quiz and returns the right answers only to the editor', async () => {
    const saved = await api.saveLesson(lessonInput(courseId, { quiz: [question(2), question(0)] }))
    const edit = await api.lessonForEdit(saved.id)
    expect(edit.quiz.map((q) => q.correct)).toEqual([2, 0])
    expect(edit.quiz[0].options.map((o) => o.en)).toEqual(['One', 'Two', 'Three'])
    expect((await api.editableLessons(courseId))[0].hasQuiz).toBe(true)

    // The visitor side never carries the key.
    state.user = member()
    const visitor = await api.lesson(saved.id)
    expect(visitor?.quiz).toHaveLength(2)
    expect(JSON.stringify(visitor)).not.toMatch(/correct/i)
    expect(await codeOf(api.lessonForEdit(saved.id))).toBe('forbidden')
  })

  it('grades with the edited answer key', async () => {
    const saved = await api.saveLesson(lessonInput(courseId, { quiz: [question(2)] }))
    state.user = member()
    expect((await api.submitQuiz(saved.id, [2])).passed).toBe(true)
    expect((await api.submitQuiz(saved.id, [0])).passed).toBe(false)
  })

  it('replaces the quiz: fewer, more or none', async () => {
    const saved = await api.saveLesson(lessonInput(courseId, { quiz: [question(0), question(1), question(2)] }))
    const firstIds = (await api.lesson(saved.id))?.quiz.map((q) => q.id) ?? []
    await api.saveLesson({ ...lessonInput(courseId, { quiz: [question(1)] }), id: saved.id })
    const after = await api.lessonForEdit(saved.id)
    expect(after.quiz).toHaveLength(1)
    expect(after.quiz[0].correct).toBe(1)
    // Questions keep their ids by position.
    expect((await api.lesson(saved.id))?.quiz[0].id).toBe(firstIds[0])

    await api.saveLesson({ ...lessonInput(courseId, { quiz: [question(1), question(2)] }), id: saved.id })
    expect((await api.lessonForEdit(saved.id)).quiz).toHaveLength(2)

    // No questions: the lesson has no quiz and is finished by reading it.
    await api.saveLesson({ ...lessonInput(courseId), id: saved.id })
    expect((await api.lessonForEdit(saved.id)).quiz).toEqual([])
    expect((await api.editableLessons(courseId))[0].hasQuiz).toBe(false)
    state.user = member()
    expect((await api.completeLesson(saved.id)).completedLessons).toEqual([saved.id])
  })

  it('shows a draft lesson to nobody but the editors', async () => {
    const draft = await api.saveCourse(courseInput({ slug: 'hidden-one', published: false }))
    const l = await api.saveLesson(lessonInput(draft.id))
    expect((await api.lessonForEdit(l.id)).id).toBe(l.id)
    state.user = member()
    expect(await api.lesson(l.id)).toBeNull()
  })
})

describe('covers', () => {
  beforeEach(() => {
    state.user = admin()
  })

  it('gives the sample course and its lessons default covers', async () => {
    const detail = await api.course('home-studio-voice')
    expect(detail?.course.cover).toBe('studio')
    expect(detail?.lessons.map((l) => l.cover)).toEqual([
      'media/academy/lesson-room.webp',
      'media/academy/lesson-mic.webp',
      'media/academy/lesson-gain.webp',
      'media/academy/lesson-delivery.webp'
    ])
    expect((await api.lesson('lesson-mic'))?.cover).toBe('media/academy/lesson-mic.webp')
  })

  it('stores, changes and removes a course cover', async () => {
    const made = await api.saveCourse(courseInput({ cover: ' nebula ' }))
    expect(made.cover).toBe('nebula')
    expect((await api.courses()).find((c) => c.id === made.id)?.cover).toBe('nebula')
    const changed = await api.saveCourse({ ...courseInput(), id: made.id, cover: 'https://example.com/a.webp' })
    expect(changed.cover).toBe('https://example.com/a.webp')
    const removed = await api.saveCourse({ ...courseInput(), id: made.id, cover: '' })
    expect(removed.cover).toBeUndefined()
    expect((await api.courses()).find((c) => c.id === made.id)?.cover).toBeUndefined()
  })

  it('stores and removes a lesson cover, in the lesson, the list and the editor', async () => {
    const courseId = (await api.saveCourse(courseInput())).id
    const saved = await api.saveLesson(lessonInput(courseId, { cover: 'media/academy/x.webp' }))
    expect(saved.cover).toBe('media/academy/x.webp')
    expect((await api.editableLessons(courseId))[0].cover).toBe('media/academy/x.webp')
    expect((await api.lessonForEdit(saved.id)).cover).toBe('media/academy/x.webp')
    expect((await api.lesson(saved.id))?.cover).toBe('media/academy/x.webp')
    const cleared = await api.saveLesson({ ...lessonInput(courseId), id: saved.id })
    expect(cleared.cover).toBeUndefined()
    expect((await api.editableLessons(courseId))[0].cover).toBeUndefined()
  })

  it('refuses a bad cover and keeps the old one', async () => {
    const made = await api.saveCourse(courseInput({ cover: 'studio' }))
    expect(await codeOf(api.saveCourse({ ...courseInput(), id: made.id, cover: 'javascript:alert(1)' }))).toBe('invalid')
    expect((await api.courses()).find((c) => c.id === made.id)?.cover).toBe('studio')
    expect(await codeOf(api.saveLesson(lessonInput(made.id, { cover: 'http://example.com/a.png' })))).toBe('invalid')
  })
})
