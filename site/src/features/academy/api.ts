import { backendEnabled } from '../backend/config'
import { localAcademyApi } from './localApi'
import { supabaseAcademyApi } from './supabaseApi'
import type {
  ApplicationInput,
  ApplicationStatus,
  Course,
  CourseDetail,
  CourseInput,
  EditableCourse,
  InstructorApplication,
  Lesson,
  LessonEdit,
  LessonInput,
  LessonSummary,
  Progress,
  QuizResult
} from './types'

/**
 * The only interface the Academy screens talk to. Two implementations, chosen the same way as the forum:
 * - supabaseApi: the live Academy, when Supabase is configured. Progress and quiz grading happen on the server;
 * - localApi: a demo that keeps progress in this browser and grades against a bundled sample course.
 *
 * Who is signed in comes from the forum (`forumApi.session()`); the Academy has no accounts of its own.
 */
export interface AcademyApi {
  readonly mode: 'demo' | 'live'

  /** Published courses, in catalogue order. */
  courses(): Promise<Course[]>
  /** A course with its lesson list, or null when the slug is unknown. */
  course(slug: string): Promise<CourseDetail | null>
  /** A lesson with its text and quiz questions, or null when the id is unknown. */
  lesson(id: string): Promise<Lesson | null>

  /** The signed-in learner's progress in a course; an empty list when signed out. */
  progress(courseId: string): Promise<Progress>
  /**
   * Marks a lesson without a quiz as finished. Safe to call twice.
   * Throws AcademyError: 'sign-in', 'not-found', 'quiz-required'.
   */
  completeLesson(lessonId: string): Promise<Progress>
  /**
   * Grades a quiz; `answers[i]` is the chosen option index for question i. Passing finishes the lesson.
   * Throws AcademyError: 'sign-in', 'not-found', 'invalid'.
   */
  submitQuiz(lessonId: string, answers: number[]): Promise<QuizResult>

  /** The signed-in member's latest instructor application, or null (also when signed out). */
  myApplication(): Promise<InstructorApplication | null>
  /**
   * Sends an instructor application; a member has at most one pending application.
   * Throws AcademyError: 'sign-in', 'invalid', 'already-pending', 'already-instructor'.
   */
  apply(input: ApplicationInput): Promise<InstructorApplication>

  /**
   * Admins only. Pending ones come oldest first. 'decided' means approved or rejected, newest decision first,
   * at most 50. Without a filter: everything, newest first, at most 200.
   */
  applications(status?: ApplicationStatus | 'decided'): Promise<InstructorApplication[]>
  /**
   * Admins only. Approving makes a plain member an instructor (moderators and admins keep their role).
   * `note` is the reason shown to a rejected applicant.
   * Throws AcademyError: 'forbidden', 'not-found', 'already-decided', 'invalid'.
   */
  decideApplication(id: string, approve: boolean, note?: string): Promise<void>

  /**
   * Editing. Admins may edit every course; an instructor only their own; everyone else gets 'forbidden'
   * ('sign-in' when signed out). The live database enforces the same rules (supabase/academy.sql).
   *
   * Courses the signed-in member may edit, drafts included, in catalogue order.
   */
  editableCourses(): Promise<EditableCourse[]>
  /**
   * Creates a course (owned by the signed-in member) or, with `input.id`, updates one.
   * Throws AcademyError: 'sign-in', 'forbidden', 'not-found', 'invalid', 'slug-taken'.
   */
  saveCourse(input: CourseInput): Promise<EditableCourse>
  /** Deletes a course with its lessons, quizzes and progress. Throws 'sign-in', 'forbidden', 'not-found'. */
  deleteCourse(id: string): Promise<void>
  /** The lessons of a course in order, also when it is a draft. Throws 'sign-in', 'forbidden', 'not-found'. */
  editableLessons(courseId: string): Promise<LessonSummary[]>
  /** A lesson with its quiz AND the right answers; only for someone who may edit the course. */
  lessonForEdit(id: string): Promise<LessonEdit>
  /**
   * Adds a lesson at the end of its course or, with `input.id`, updates it and replaces its quiz.
   * Throws AcademyError: 'sign-in', 'forbidden', 'not-found', 'invalid', 'conflict'.
   */
  saveLesson(input: LessonInput): Promise<LessonEdit>
  /** Deletes a lesson with its quiz; the lessons after it move up. Throws 'sign-in', 'forbidden', 'not-found'. */
  deleteLesson(id: string): Promise<void>
  /**
   * Puts a course's lessons in this order; `lessonIds` must list every lesson of the course once.
   * Throws AcademyError: 'sign-in', 'forbidden', 'not-found', 'invalid', 'conflict'.
   */
  reorderLessons(courseId: string, lessonIds: string[]): Promise<void>

  /** Notifies when progress, applications or course content change; returns an unsubscribe function. */
  subscribe(fn: () => void): () => void
}

export const academyApi: AcademyApi = backendEnabled ? supabaseAcademyApi : localAcademyApi
