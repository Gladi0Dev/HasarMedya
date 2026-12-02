import { bannerStyle } from '../../config/banners'
import { academyApi } from '../../features/academy/api'
import { useLocalized, useProgress } from '../../features/academy/hooks'
import { useLoad } from '../../features/forum/hooks'
import { CourseBookmark } from '../../features/library/CourseBookmark'
import { useT } from '../../i18n'
import { Link } from '../../lib/router'
import { Button } from '../../ui/Button'
import { cx } from '@arwes/react'

import { Heading, Lead } from '../../ui/Heading'
import { Panel } from '../../ui/Panel'
import { NotFound } from '../NotFound'
import { Breadcrumbs } from '../forum/shared'
import { AcademyDemoNotice, AcademyOffline, CourseMeta, CoverImage, Loading, ProgressBar, coverStyle } from './shared'

export function AcademyCourse({ slug }: { slug: string }) {
  const t = useT()
  const text = useLocalized()
  const { data, error, reload } = useLoad(() => academyApi.course(slug), slug)
  const progress = useProgress(data?.course.id ?? '')

  if (error && data === undefined) {
    return (
      <div className="container page">
        <AcademyOffline onRetry={reload} />
      </div>
    )
  }
  if (data === null) return <NotFound />
  if (!data) {
    return (
      <div className="container page">
        <Loading />
      </div>
    )
  }

  const { course } = data
  const lessons = [...data.lessons].sort((a, b) => a.order - b.order)
  const completed = new Set(progress?.completedLessons ?? [])
  const doneCount = lessons.filter((l) => completed.has(l.id)).length
  const finished = lessons.length > 0 && doneCount === lessons.length
  const next = lessons.find((l) => !completed.has(l.id)) ?? lessons[0]
  // The course cover wins; without one the instructor's profile background is used, as before.
  const headStyle = coverStyle(course.cover) ?? bannerStyle(course.instructor.banner)

  return (
    <div className="container page page--narrow">
      <Breadcrumbs items={[{ to: '/academy', label: t.academy.title }, { label: text(course.title) }]} />
      <header className={cx('course-head', headStyle && 'has-banner course-head--banner')} style={headStyle}>
        <Heading level={1}>{text(course.title)}</Heading>
        <Lead>{text(course.summary)}</Lead>
        <CourseMeta course={course} />
        <CourseBookmark courseId={course.id} />
      </header>
      <AcademyDemoNotice />

      {finished && (
        <Panel frame="corners" tone="amber" className="acad-done" role="status">
          <p>
            <strong>{t.academy.course.completedTitle}</strong> {t.academy.course.completedBody}
          </p>
        </Panel>
      )}

      <Panel frame="kranox" className="acad-course">
        <div className="acad-course__head">
          <h2 className="side-title">{t.academy.course.lessonsTitle}</h2>
          <span className="acad-card__count">{t.academy.progress(doneCount, lessons.length)}</span>
        </div>
        {doneCount > 0 && <ProgressBar done={doneCount} total={lessons.length} label={t.academy.progressLabel} />}
        {lessons.length === 0 ? (
          <p className="empty">{t.academy.course.noLessons}</p>
        ) : (
          <ol className="acad-lessons">
            {lessons.map((l) => {
              const done = completed.has(l.id)
              return (
                <li key={l.id} className={done ? 'is-done' : undefined}>
                  <Link to={`/academy/lesson/${l.id}`} className={cx('acad-lesson-link', l.cover && 'has-cover')}>
                    <span className="acad-lesson-link__num" aria-hidden="true">
                      {done ? '✓' : l.order}
                    </span>
                    <span className="acad-lesson-link__title">{text(l.title)}</span>
                    <span className="acad-lesson-link__meta">
                      {done && <span className="tag acad-tag--done">{t.academy.course.done}</span>}
                      {l.hasQuiz && <span className="tag acad-tag--quiz">{t.academy.course.quizTag}</span>}
                      <span>{t.academy.minutes(l.minutes)}</span>
                    </span>
                    <CoverImage cover={l.cover} className="acad-lesson-link__cover" />
                  </Link>
                </li>
              )
            })}
          </ol>
        )}
        {next && (
          <div className="row-actions">
            <Button tone="signal" to={`/academy/lesson/${next.id}`}>
              {finished ? t.academy.course.review : doneCount > 0 ? t.academy.course.resume : t.academy.course.start}
            </Button>
          </div>
        )}
      </Panel>
    </div>
  )
}
