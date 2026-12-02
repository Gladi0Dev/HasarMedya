import { cx } from '@arwes/react'

import { useT } from '../../i18n'
import { useMarks } from './hooks'
import { statusOf, toggled } from './types'
import './library.css'

/** A small "I'm interested" toggle for a course card. Pressing it again removes the mark. */
export function CourseBookmark({ courseId, className }: { courseId: string; className?: string }) {
  const t = useT()
  const { marks, set } = useMarks()
  const on = statusOf(marks, 'course', courseId) === 'interested'
  return (
    <button
      type="button"
      className={cx('marks__btn', 'is-interested', on && 'is-on', className)}
      aria-pressed={on}
      onClick={() => void set('course', courseId, toggled(on ? 'interested' : undefined, 'interested'))}
    >
      {on ? t.library.bookmark.on : t.library.bookmark.add}
    </button>
  )
}
