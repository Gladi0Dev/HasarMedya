import { useEffect, useMemo, useState } from 'react'

import { local } from '../../lib/storage'
import { useSession } from '../forum/hooks'
import { libraryApi } from '../library/api'
import { useMarks } from '../library/hooks'
import { useLevel } from '../xp/hooks'
import { onMemberChange } from './events'
import { loadLastCheck } from './lastCheck'
import { type CourseProgress, type MemberSnapshot, type RawCourse, courseProgress, nameOf } from './snapshot'
import { loadWizardPrefs } from './wizardPrefs'

/** The most courses read for a snapshot; the catalogue is small, this only guards a runaway one. */
const MAX_COURSES = 20

/**
 * Reads every published course with the member's progress. The Academy data layer is loaded here, on
 * demand, so it stays out of the main bundle (E.V.A lives there). Never throws: a failure is "no courses".
 */
export async function loadAcademyProgress(): Promise<CourseProgress[]> {
  try {
    const { academyApi } = await import('../academy/api')
    const courses = (await academyApi.courses()).slice(0, MAX_COURSES)
    const out: CourseProgress[] = []
    for (const c of courses) {
      const [detail, progress] = await Promise.all([academyApi.course(c.slug), academyApi.progress(c.id)])
      if (!detail) continue
      const raw: RawCourse = {
        id: c.id,
        slug: c.slug,
        title: c.title,
        level: c.level,
        lessons: detail.lessons.map((l) => ({ id: l.id, title: l.title }))
      }
      out.push(courseProgress(raw, progress.completedLessons))
    }
    return out
  } catch {
    return []
  }
}

/** Subscribes to Academy changes (a finished lesson) without pulling the Academy into the main bundle. */
function watchAcademy(fn: () => void): () => void {
  let off: (() => void) | null = null
  let gone = false
  void import('../academy/api').then(({ academyApi }) => {
    if (!gone) off = academyApi.subscribe(fn)
  })
  return () => {
    gone = true
    off?.()
  }
}

/**
 * What the app knows about the signed-in member, or null when nobody is signed in.
 * `withAcademy` false skips the Academy read (E.V.A passes false until its panel has been opened).
 * Until the Academy answers, `academyReady` is false and `courses` is empty.
 */
export function useMemberSnapshot(withAcademy = true): MemberSnapshot | null {
  const me = useSession()
  const { xp, level, rank } = useLevel()
  const { marks } = useMarks()
  const [tick, setTick] = useState(0)
  const [academy, setAcademy] = useState<{ userId: string; courses: CourseProgress[] } | null>(null)

  // Marks come from the library hook; the other parts change on events.
  useEffect(() => onMemberChange(() => setTick((n) => n + 1)), [])
  useEffect(() => libraryApi.subscribe(() => setTick((n) => n + 1)), [])

  const userId = me?.id ?? null
  useEffect(() => {
    if (!userId || !withAcademy) return
    let alive = true
    const read = () =>
      void loadAcademyProgress().then((courses) => {
        if (alive) setAcademy({ userId, courses })
      })
    read()
    const off = watchAcademy(read)
    return () => {
      alive = false
      off()
    }
  }, [userId, withAcademy])

  const courses = academy && academy.userId === userId ? academy.courses : null
  return useMemo<MemberSnapshot | null>(() => {
    if (!me) return null
    return {
      id: me.id,
      name: nameOf(me),
      role: me.role,
      xp,
      level,
      rank,
      academyReady: courses !== null,
      courses: courses ?? [],
      triviaBest: Math.max(0, Math.floor(local.get('trivia-best', 0))),
      check: loadLastCheck(me.id),
      wizard: loadWizardPrefs(),
      marks
    }
    // `tick` is how a changed check or wizard answer (read from storage above) reaches the snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, xp, level, rank, marks, courses, tick])
}
