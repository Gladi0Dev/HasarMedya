import type { Localized } from '../academy/types'
import type { WizardAnswers } from '../games/match'
import { type Mark } from '../library/types'
import type { Rank } from '../xp/level'
import type { LastCheck } from './lastCheck'

// What E.V.A and the suggestions know about the signed-in member. Pure: the hook in hooks.ts gathers the
// pieces, this file only shapes them. Everything here stays in the browser; what may go to the language
// model is a much smaller, whitelisted copy (eva/remote.ts → buildMemberFacts), and only with permission.

export type CourseLevelName = 'beginner' | 'intermediate' | 'advanced'

export interface LessonProgress {
  id: string
  title: Localized
  done: boolean
}

/** A published course with the member's progress in it. */
export interface CourseProgress {
  id: string
  slug: string
  title: Localized
  level: CourseLevelName
  lessons: LessonProgress[]
  /** Lessons finished (never more than the lessons that exist). */
  done: number
  total: number
  /** The first lesson not finished yet, in course order; undefined when all are. */
  next?: { id: string; title: Localized }
}

export interface MemberSnapshot {
  id: string
  name: string
  role: string
  xp: number
  level: number
  rank: Rank
  /** False until the Academy data has been read (it is loaded on demand). */
  academyReady: boolean
  courses: CourseProgress[]
  triviaBest: number
  check: LastCheck | null
  wizard: WizardAnswers | null
  marks: Mark[]
}

export interface RawCourse {
  id: string
  slug: string
  title: Localized
  level: CourseLevelName
  lessons: Array<{ id: string; title: Localized }>
}

/** Joins a course and its lessons with the ids the member has finished. */
export function courseProgress(course: RawCourse, completed: readonly string[]): CourseProgress {
  const finished = new Set(completed)
  const lessons = course.lessons.map((l) => ({ id: l.id, title: l.title, done: finished.has(l.id) }))
  const next = lessons.find((l) => !l.done)
  return {
    id: course.id,
    slug: course.slug,
    title: course.title,
    level: course.level,
    lessons,
    done: lessons.filter((l) => l.done).length,
    total: lessons.length,
    next: next ? { id: next.id, title: next.title } : undefined
  }
}

export const isStarted = (c: CourseProgress) => c.done > 0 && c.done < c.total
export const isFinished = (c: CourseProgress) => c.total > 0 && c.done >= c.total

/** The display name: the profile's own name, else the username. */
export function nameOf(p: { displayName?: string; username: string }): string {
  return (p.displayName?.trim() || p.username).slice(0, 60)
}

/** The lesson a member should do next: the next lesson of the most recently started course (the first one that is in progress). */
export function nextLesson(s: Pick<MemberSnapshot, 'courses'>): { course: CourseProgress; lesson: { id: string; title: Localized } } | null {
  const c = s.courses.find(isStarted)
  return c?.next ? { course: c, lesson: c.next } : null
}
