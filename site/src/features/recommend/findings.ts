import type { FindingId } from '../academy/audio'
import { fold } from '../eva/text'
import type { CourseProgress } from '../member/snapshot'

// Which lesson helps with which recording-check finding. The courses are written by instructors, so a
// lesson is found by a word in its title (in either language), not by id. The words are in folded form
// (lowercase, no accents). An empty list means no lesson fits (nothing to learn, or a file problem).
// recommend.test.ts checks every finding is listed and the words find the sample course's lessons.

export const FINDING_TOPICS: Record<FindingId, readonly string[]> = {
  ok: [],
  empty: [],
  'too-short': [],
  // Noise is mostly the room; the microphone's distance is the second thing to try.
  'noise-problem': ['oda', 'yanki', 'room', 'echo', 'mikrofon', 'microphone'],
  'noise-high': ['oda', 'yanki', 'room', 'echo', 'mikrofon', 'microphone'],
  'mostly-silent': ['mikrofon', 'microphone', 'kazanc', 'gain'],
  clipping: ['kazanc', 'kirpilma', 'gain', 'clipping'],
  'hot-peak': ['kazanc', 'kirpilma', 'gain', 'clipping'],
  'too-quiet': ['kazanc', 'kirpilma', 'gain', 'clipping'],
  'low-sample-rate': ['teslim', 'delivery'],
  'bit-depth': ['teslim', 'delivery'],
  'not-wav': ['teslim', 'delivery'],
  multichannel: ['teslim', 'delivery'],
  'dc-offset': ['teslim', 'delivery']
}

export interface LessonPick {
  course: CourseProgress
  lesson: { id: string; title: { tr: string; en: string } }
  finding: FindingId
}

/** The first unfinished lesson (in any course) whose title holds one of the words; null when none does. */
function lessonFor(finding: FindingId, courses: readonly CourseProgress[]): LessonPick | null {
  for (const word of FINDING_TOPICS[finding]) {
    for (const course of courses) {
      const lesson = course.lessons.find((l) => !l.done && (fold(l.title.tr).includes(word) || fold(l.title.en).includes(word)))
      if (lesson) return { course, lesson: { id: lesson.id, title: lesson.title }, finding }
    }
  }
  return null
}

/** Lessons that fit the findings, most serious finding first, one per lesson. */
export function lessonsForFindings(findings: ReadonlyArray<{ id: FindingId }>, courses: readonly CourseProgress[], limit = 2): LessonPick[] {
  const out: LessonPick[] = []
  for (const f of findings) {
    const pick = lessonFor(f.id, courses)
    if (pick && !out.some((o) => o.lesson.id === pick.lesson.id)) out.push(pick)
    if (out.length >= limit) break
  }
  return out
}
