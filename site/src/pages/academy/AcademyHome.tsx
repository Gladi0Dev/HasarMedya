import { academyApi } from '../../features/academy/api'
import { useLocalized, useProgress } from '../../features/academy/hooks'
import type { Course } from '../../features/academy/types'
import { useLoad } from '../../features/forum/hooks'
import { CourseBookmark } from '../../features/library/CourseBookmark'
import { useT } from '../../i18n'
import { Link } from '../../lib/router'
import { Heading, Lead } from '../../ui/Heading'
import { Panel } from '../../ui/Panel'
import { AcademyDemoNotice, AcademyOffline, CourseMeta, CoverImage, Loading, ProgressBar } from './shared'

function CourseCard({ course }: { course: Course }) {
  const t = useT()
  const text = useLocalized()
  const progress = useProgress(course.id)
  const done = progress?.completedLessons.length ?? 0

  return (
    <li>
      <Panel frame="corners" interactive className="acad-card">
        <CoverImage cover={course.cover} className="acad-card__cover" />
        <h2 className="acad-card__title">
          <Link to={`/academy/course/${course.slug}`}>{text(course.title)}</Link>
        </h2>
        <CourseMeta course={course} />
        <p className="acad-card__summary">{text(course.summary)}</p>
        <CourseBookmark courseId={course.id} />
        {done > 0 && (
          <div className="acad-card__progress">
            <ProgressBar done={done} total={course.lessonCount} label={t.academy.progressLabel} />
            <span className="acad-card__count">{t.academy.progress(done, course.lessonCount)}</span>
          </div>
        )}
      </Panel>
    </li>
  )
}

export function AcademyHome() {
  const t = useT()
  const { data, error, reload } = useLoad(() => academyApi.courses(), 'academy-home')

  return (
    <div className="container page">
      <Heading level={1}>{t.academy.title}</Heading>
      <Lead>{t.academy.lead}</Lead>
      <AcademyDemoNotice />
      <p className="acad-apply-link">
        <Link to="/academy/apply">{t.academy.becomeInstructor}</Link>
      </p>
      <Panel frame="corners" interactive className="acad-check-card">
        <h2 className="acad-card__title">
          <Link to="/academy/check">{t.academy.check.title}</Link>
        </h2>
        <p className="acad-card__summary">{t.academy.check.cardBody}</p>
      </Panel>
      {!!error && !data && <AcademyOffline onRetry={reload} />}
      {!data && !error && <Loading />}
      {data && data.length === 0 && <p className="empty">{t.academy.empty}</p>}
      {data && data.length > 0 && (
        <ul className="acad-grid">
          {data.map((c) => (
            <CourseCard key={c.id} course={c} />
          ))}
        </ul>
      )}
    </div>
  )
}
