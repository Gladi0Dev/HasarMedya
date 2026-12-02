import type { FindingId } from '../academy/audio'
import { type CourseProgress, type MemberSnapshot, isFinished, isStarted } from '../member/snapshot'
import type { Rank } from '../xp/level'
import { lessonsForFindings } from './findings'

// Course suggestions. Order: a course the member has started (its next lesson), then a lesson that fits
// what the last recording check found, then courses not started yet, nearest to the member's level first.
// Finished courses never come back. Pure.

export type CourseReason =
  /** The member is in the middle of this course. */
  | { kind: 'continue' }
  /** This lesson helps with a finding of the last recording check. */
  | { kind: 'check'; finding: FindingId }
  /** Not started, and the course's level matches the member's rank. */
  | { kind: 'level' }
  /** Not started. */
  | { kind: 'new' }

export interface CourseRec {
  course: CourseProgress
  /** The lesson to open; for a course not started it is the first one. */
  lesson?: { id: string; title: { tr: string; en: string } }
  reason: CourseReason
}

const LEVELS = ['beginner', 'intermediate', 'advanced'] as const

/** The course level that suits a rank. */
export function targetLevel(rank: Rank): (typeof LEVELS)[number] {
  if (rank === 'E' || rank === 'D') return 'beginner'
  if (rank === 'C' || rank === 'B') return 'intermediate'
  return 'advanced'
}

type Input = Pick<MemberSnapshot, 'rank' | 'check'>

export function recommendCourses(snapshot: Input, courses: readonly CourseProgress[], limit = 5): CourseRec[] {
  const out: CourseRec[] = []
  const used = new Set<string>()
  const push = (rec: CourseRec) => {
    if (rec.lesson && used.has(rec.lesson.id)) return
    if (rec.lesson) used.add(rec.lesson.id)
    out.push(rec)
  }

  for (const c of courses) {
    if (isStarted(c) && c.next) push({ course: c, lesson: c.next, reason: { kind: 'continue' } })
  }

  if (snapshot.check) {
    for (const p of lessonsForFindings(snapshot.check.findings, courses)) {
      push({ course: p.course, lesson: p.lesson, reason: { kind: 'check', finding: p.finding } })
    }
  }

  const target = LEVELS.indexOf(targetLevel(snapshot.rank))
  const fresh = courses
    .map((c, order) => ({ c, order }))
    .filter(({ c }) => c.total > 0 && c.done === 0 && !isFinished(c))
    .sort((a, b) => Math.abs(LEVELS.indexOf(a.c.level) - target) - Math.abs(LEVELS.indexOf(b.c.level) - target) || a.order - b.order)
  for (const { c } of fresh) {
    push({ course: c, lesson: c.next, reason: { kind: LEVELS.indexOf(c.level) === target ? 'level' : 'new' } })
  }

  return out.slice(0, limit)
}
