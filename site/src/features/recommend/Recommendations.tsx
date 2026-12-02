import { useContentState } from '../../content/store'
import { pick } from '../../content/types'
import { useI18n, useT } from '../../i18n'
import { Button } from '../../ui/Button'
import { Panel } from '../../ui/Panel'
import { useSession } from '../forum/hooks'
import { CourseBookmark } from '../library/CourseBookmark'
import { GameMarks } from '../library/GameMarks'
import { useMemberSnapshot } from '../member/hooks'
import { nextLesson } from '../member/snapshot'
import { recommendCourses } from './courses'
import { recommendGames } from './games'
import '../library/library.css'
import './recommend.css'

/**
 * "For you": the next lesson, courses that suit the member and game suggestions. Everything is worked out
 * in the browser from the member's own progress, last recording check, game wizard answers and marks.
 */
export function Recommendations() {
  const t = useT()
  const r = t.recommend
  const { locale } = useI18n()
  const me = useSession()
  const snapshot = useMemberSnapshot()
  const games = useContentState().content?.games ?? []

  if (!me || !snapshot) {
    return (
      <Panel frame="corners" as="section" className="rec">
        <h2 className="rec__title">{r.title}</h2>
        <p className="rec__note">{r.signedOut}</p>
      </Panel>
    )
  }

  const next = nextLesson(snapshot)
  const courseRecs = recommendCourses(snapshot, snapshot.courses, 5).filter((x) => x.lesson?.id !== next?.lesson.id || x.reason.kind !== 'continue')
  const gameRecs = recommendGames(snapshot, games, 3)

  return (
    <div className="rec">
      <Panel frame="corners" as="section">
        <h2 className="rec__title">{r.nextTitle}</h2>
        {!snapshot.academyReady ? (
          <p className="rec__note">{r.loading}</p>
        ) : next ? (
          <div className="rec__item">
            <p className="rec__name">{pick(next.lesson.title, locale)}</p>
            <p className="rec__meta">
              {pick(next.course.title, locale)} · {r.continueCourse(next.course.done, next.course.total)}
            </p>
            <div className="rec__actions">
              <Button size="small" tone="signal" to={`/academy/lesson/${next.lesson.id}`}>
                {r.openLesson}
              </Button>
            </div>
          </div>
        ) : (
          <p className="rec__note">{r.noNext}</p>
        )}
      </Panel>

      <Panel frame="corners" as="section">
        <h2 className="rec__title">{r.coursesTitle}</h2>
        {!snapshot.academyReady ? (
          <p className="rec__note">{r.loading}</p>
        ) : courseRecs.length === 0 ? (
          <p className="rec__note">{r.noCourses}</p>
        ) : (
          <ul className="rec__list">
            {courseRecs.map(({ course, lesson, reason }) => (
              <li key={`${course.id}:${lesson?.id ?? ''}`} className="rec__item">
                <p className="rec__name">{pick(course.title, locale)}</p>
                <p className="rec__meta">
                  {r.levels[course.level]} · {r.lessonCount(course.total)} · {r.reasons[reason.kind]}
                </p>
                {lesson && reason.kind !== 'new' && reason.kind !== 'level' && <p className="rec__why">{pick(lesson.title, locale)}</p>}
                <div className="rec__actions">
                  <Button size="small" to={lesson && reason.kind !== 'new' && reason.kind !== 'level' ? `/academy/lesson/${lesson.id}` : `/academy/course/${course.slug}`}>
                    {lesson && reason.kind !== 'new' && reason.kind !== 'level' ? r.openLesson : r.openCourse}
                  </Button>
                  <CourseBookmark courseId={course.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel frame="corners" as="section">
        <h2 className="rec__title">{r.gamesTitle}</h2>
        {gameRecs.items.length === 0 ? (
          <p className="rec__note">{r.noGames}</p>
        ) : (
          <ul className="rec__list">
            {gameRecs.items.map(({ game, fit }) => (
              <li key={game.id} className="rec__item">
                <p className="rec__name">{game.name}</p>
                <p className="rec__meta">
                  {[game.year, game.genres.map((g) => t.genres[g] ?? g).join(', '), fit !== undefined ? r.fit(fit) : ''].filter(Boolean).join(' · ')}
                </p>
                <p className="rec__why">{pick(game.why, locale)}</p>
                <GameMarks gameId={game.id} name={game.name} />
              </li>
            ))}
          </ul>
        )}
        <p className="rec__note">{gameRecs.basis === 'prefs' ? r.basisPrefs : r.basisMix}</p>
        {gameRecs.tryWizard && (
          <div className="rec__actions">
            <p className="rec__note">{r.tryWizard}</p>
            <Button size="small" tone="signal" to="/wizard">
              {r.wizardCta}
            </Button>
          </div>
        )}
      </Panel>
    </div>
  )
}
