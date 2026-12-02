import { backgroundUrl, isBannerKey } from '../../config/banners'

/** Text kept in both site languages. */
export interface Localized {
  tr: string
  en: string
}

export type CourseLevel = 'beginner' | 'intermediate' | 'advanced'

export interface Instructor {
  id: string
  name: string
  /** The instructor's ready-made profile background (config/banners.ts), if they chose one. */
  banner?: string
}

export interface Course {
  id: string
  /** Used in the address: #/academy/course/<slug>. */
  slug: string
  title: Localized
  summary: Localized
  level: CourseLevel
  instructor: Instructor
  lessonCount: number
  /** Total reading and practice time, in minutes. */
  minutes: number
  /** Cover picture: a ready-made key (config/banners.ts) or an https / media/ address. Absent when none. */
  cover?: string
}

export interface LessonSummary {
  id: string
  courseId: string
  /** Position in the course, starting at 1. */
  order: number
  title: Localized
  minutes: number
  hasQuiz: boolean
  /** Lesson cover, same kinds of value as Course.cover. Absent when none. */
  cover?: string
}

/** A quiz question as the learner sees it. The right answer never reaches the browser on the live site. */
export interface QuizQuestion {
  id: string
  prompt: Localized
  options: Localized[]
}

export interface Lesson extends LessonSummary {
  /** Plain text; a blank line starts a new paragraph, a line starting with "- " is a list item. */
  body: Localized
  quiz: QuizQuestion[]
}

export interface CourseDetail {
  course: Course
  lessons: LessonSummary[]
}

/** What the signed-in learner has finished in one course. Empty when signed out. */
export interface Progress {
  courseId: string
  completedLessons: string[]
}

export interface QuizResult {
  /** One entry per question, in the order the questions were shown. */
  correct: boolean[]
  score: number
  total: number
  passed: boolean
  /** The course progress after this attempt. */
  progress: Progress
}

/** Share of right answers needed to pass a quiz. */
export const QUIZ_PASS_RATIO = 0.7

export type ApplicationStatus = 'pending' | 'approved' | 'rejected'

/** A member's request to become an instructor, as the member and the admins see it. */
export interface InstructorApplication {
  id: string
  userId: string
  applicant: Instructor
  /** Area of expertise, one short line. */
  field: string
  /** What the applicant wants to teach. */
  pitch: string
  /** Portfolio address (https only), or null. */
  link: string | null
  status: ApplicationStatus
  /** The admin's reason when the application was rejected. */
  note: string | null
  createdAt: string
  decidedAt: string | null
}

/** What the applicant types. */
export interface ApplicationInput {
  field: string
  pitch: string
  link?: string | null
}

/** Kept in sync with the CHECK constraints in supabase/academy-applications.sql. */
export const APPLICATION_LIMITS = {
  fieldMin: 3,
  fieldMax: 80,
  pitchMin: 40,
  pitchMax: 1500,
  linkMax: 300,
  noteMax: 300
} as const

export type ApplicationProblem = 'field-short' | 'field-long' | 'pitch-short' | 'pitch-long' | 'link-invalid'

/** True for an address the site may link to: https and nothing else. */
export function isHttpsLink(value: string): boolean {
  if (!/^https:\/\/\S+$/.test(value)) return false
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

/** The first thing wrong with an application, or null when it can be sent. The server checks the same rules. */
export function checkApplication(input: ApplicationInput): ApplicationProblem | null {
  const L = APPLICATION_LIMITS
  const field = input.field.trim().length
  const pitch = input.pitch.trim().length
  const link = (input.link ?? '').trim()
  if (field < L.fieldMin) return 'field-short'
  if (field > L.fieldMax) return 'field-long'
  if (pitch < L.pitchMin) return 'pitch-short'
  if (pitch > L.pitchMax) return 'pitch-long'
  if (link && (link.length > L.linkMax || !isHttpsLink(link))) return 'link-invalid'
  return null
}

export type AcademyErrorCode =
  /** The action needs a signed-in crew member. */
  | 'sign-in'
  | 'not-found'
  /** The member already has a pending application. */
  | 'already-pending'
  /** The member is already an instructor or an admin. */
  | 'already-instructor'
  /** The application was decided already (someone else got there first). */
  | 'already-decided'
  /** Only admins may do this. */
  | 'forbidden'
  /** The lesson has a quiz; it is finished by passing the quiz, not by marking it read. */
  | 'quiz-required'
  /** The answers do not match the quiz (wrong count or an option that does not exist). */
  | 'invalid'
  /** Another course already uses this address (slug). */
  | 'slug-taken'
  /** Someone else changed the same lesson or course first (a position or name collided). */
  | 'conflict'
  | 'failed'

export class AcademyError extends Error {
  readonly code: AcademyErrorCode

  constructor(code: AcademyErrorCode) {
    super(code)
    this.name = 'AcademyError'
    this.code = code
  }
}

// ---------- Editing (admins and a course's own instructor) ----------

/** A course as the editor sees it: also unpublished, with its place in the catalogue. */
export interface EditableCourse extends Course {
  /** Set on the live site when the cover could not be stored because supabase/academy-covers.sql has not run. */
  coverUnsaved?: boolean
  published: boolean
  /** Catalogue order; lower comes first. */
  position: number
}

/** What the course form sends. Without `id` it creates a course owned by the signed-in member. */
export interface CourseInput {
  id?: string
  slug: string
  title: Localized
  summary: Localized
  level: CourseLevel
  published: boolean
  position: number
  /** Cover picture; empty or absent removes it. */
  cover?: string
}

/** A quiz question with its answer key. Only ever sent to someone who may edit the course. */
export interface QuestionInput {
  prompt: Localized
  options: Localized[]
  /** Index of the right option. */
  correct: number
}

/** A lesson with its quiz and answers, for the lesson form. */
export interface LessonEdit extends Omit<Lesson, 'quiz' | 'hasQuiz'> {
  /** Set on the live site when the cover could not be stored because supabase/academy-covers.sql has not run. */
  coverUnsaved?: boolean
  quiz: QuestionInput[]
}

/** What the lesson form sends. Without `id` it adds a lesson at the end of the course. */
export interface LessonInput {
  id?: string
  courseId: string
  title: Localized
  body: Localized
  minutes: number
  quiz: QuestionInput[]
  /** Cover picture; empty or absent removes it. */
  cover?: string
}

/** Kept in sync with the CHECK constraints in supabase/academy.sql (options text has no database limit). */
export const EDIT_LIMITS = {
  slugMin: 3,
  slugMax: 60,
  courseTitleMin: 3,
  titleMax: 140,
  lessonTitleMin: 2,
  summaryMax: 600,
  positionMax: 9999,
  bodyMax: 20000,
  minutesMin: 1,
  minutesMax: 600,
  promptMin: 2,
  promptMax: 400,
  optionMax: 200,
  optionsMin: 2,
  optionsMax: 6,
  questionsMax: 30,
  coverMax: 500
} as const

export const COURSE_LEVELS: readonly CourseLevel[] = ['beginner', 'intermediate', 'advanced']

export type CourseProblem = 'slug' | 'title-tr' | 'title-en' | 'summary-tr' | 'summary-en' | 'level' | 'position' | 'cover'

export type QuestionProblemCode =
  | 'prompt-tr'
  | 'prompt-en'
  | 'options-count'
  | 'options-mismatch'
  | 'option-empty'
  | 'option-long'
  | 'correct'

export type LessonProblemCode = 'title-tr' | 'title-en' | 'body-tr' | 'body-en' | 'minutes' | 'quiz-count' | 'cover' | QuestionProblemCode

export interface LessonProblem {
  code: LessonProblemCode
  /** For question problems: the question's index, from 0. */
  question?: number
}

const inRange = (text: string, min: number, max: number) => {
  const n = text.trim().length
  return n >= min && n <= max
}

/**
 * True for a cover value the site may use: empty (no cover), a ready-made key, an https:// address or a
 * site-relative media/ path. Same character rules as backgroundUrl(), so the value is safe inside url("...").
 * Kept in sync with the CHECK in supabase/academy-covers.sql.
 */
export function isValidCover(value: string | null | undefined): boolean {
  const v = (value ?? '').trim()
  if (!v) return true
  if (v.length > EDIT_LIMITS.coverMax) return false
  if (isBannerKey(v)) return true
  if (backgroundUrl(v) === undefined || v.includes('..')) return false
  if (/^https:\/\/[^/\s]/.test(v)) return true
  return /^media\/[\w./%-]+$/.test(v)
}

/** A cover as a picture address for CSS or <img>, resolved against the site's base path. Odd values give undefined. */
export function coverSrc(value: string | null | undefined, baseUrl: string = import.meta.env.BASE_URL): string | undefined {
  const v = (value ?? '').trim()
  if (!v || !isValidCover(v)) return undefined
  if (/^media\//.test(v)) return (baseUrl.endsWith('/') ? baseUrl : baseUrl + '/') + v
  return backgroundUrl(v)
}

/** The first thing wrong with a course, or null when it can be saved. The database checks the same rules. */
export function checkCourse(input: CourseInput): CourseProblem | null {
  const L = EDIT_LIMITS
  const slug = input.slug.trim()
  // Same shape as the database: lowercase words joined by single hyphens.
  if (slug.length < L.slugMin || slug.length > L.slugMax || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return 'slug'
  if (!inRange(input.title.tr, L.courseTitleMin, L.titleMax)) return 'title-tr'
  if (!inRange(input.title.en, L.courseTitleMin, L.titleMax)) return 'title-en'
  if (input.summary.tr.trim().length > L.summaryMax) return 'summary-tr'
  if (input.summary.en.trim().length > L.summaryMax) return 'summary-en'
  if (!COURSE_LEVELS.includes(input.level)) return 'level'
  if (!Number.isInteger(input.position) || input.position < 0 || input.position > L.positionMax) return 'position'
  if (!isValidCover(input.cover)) return 'cover'
  return null
}

/** The first thing wrong with one quiz question, or null. */
export function checkQuestion(q: QuestionInput): QuestionProblemCode | null {
  const L = EDIT_LIMITS
  if (!inRange(q.prompt.tr, L.promptMin, L.promptMax)) return 'prompt-tr'
  if (!inRange(q.prompt.en, L.promptMin, L.promptMax)) return 'prompt-en'
  const count = q.options.length
  if (count < L.optionsMin || count > L.optionsMax) return 'options-count'
  // Each option carries both languages, so the counts match by construction; this guards bad input.
  if (q.options.some((o) => typeof o.tr !== 'string' || typeof o.en !== 'string')) return 'options-mismatch'
  if (q.options.some((o) => !o.tr.trim() || !o.en.trim())) return 'option-empty'
  if (q.options.some((o) => o.tr.trim().length > L.optionMax || o.en.trim().length > L.optionMax)) return 'option-long'
  if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct >= count) return 'correct'
  return null
}

/** The first thing wrong with a lesson and its quiz, or null when it can be saved. */
export function checkLesson(input: LessonInput): LessonProblem | null {
  const L = EDIT_LIMITS
  if (!inRange(input.title.tr, L.lessonTitleMin, L.titleMax)) return { code: 'title-tr' }
  if (!inRange(input.title.en, L.lessonTitleMin, L.titleMax)) return { code: 'title-en' }
  if (input.body.tr.trim().length > L.bodyMax) return { code: 'body-tr' }
  if (input.body.en.trim().length > L.bodyMax) return { code: 'body-en' }
  if (!Number.isInteger(input.minutes) || input.minutes < L.minutesMin || input.minutes > L.minutesMax) return { code: 'minutes' }
  if (!isValidCover(input.cover)) return { code: 'cover' }
  if (input.quiz.length > L.questionsMax) return { code: 'quiz-count' }
  for (let i = 0; i < input.quiz.length; i++) {
    const code = checkQuestion(input.quiz[i])
    if (code) return { code, question: i }
  }
  return null
}
