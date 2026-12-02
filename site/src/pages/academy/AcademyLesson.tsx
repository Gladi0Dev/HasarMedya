import { type FormEvent, useEffect, useRef, useState } from 'react'
import { cx, useBleeps } from '@arwes/react'

import type { SoundName } from '../../config/sounds'
import { academyApi } from '../../features/academy/api'
import { academyErrorText, useLocalized, useProgress } from '../../features/academy/hooks'
import { type Lesson, type Progress, QUIZ_PASS_RATIO, type QuizResult } from '../../features/academy/types'
import { useLoad, useSession } from '../../features/forum/hooks'
import { awardXpAll } from '../../features/xp/hooks'
import type { XpKind } from '../../features/xp/types'
import { useT } from '../../i18n'
import { Link } from '../../lib/router'
import { showToast } from '../../lib/toast'
import { SignIn } from '../../station/SignIn'
import { Button } from '../../ui/Button'
import { Heading } from '../../ui/Heading'
import { Panel } from '../../ui/Panel'
import { NotFound } from '../NotFound'
import { Breadcrumbs } from '../forum/shared'
import { LessonBody } from './LessonBody'
import { AcademyDemoNotice, AcademyOffline, Loading, coverStyle } from './shared'

async function loadLesson(id: string) {
  const lesson = await academyApi.lesson(id)
  if (!lesson) return { lesson: null, detail: null }
  // A lesson only knows its course id; the slug and the lesson list come from the catalogue.
  const courses = await academyApi.courses()
  const course = courses.find((c) => c.id === lesson.courseId) ?? null
  const detail = course ? await academyApi.course(course.slug) : null
  return { lesson, detail }
}

export function AcademyLesson({ id }: { id: string }) {
  const t = useT()
  const text = useLocalized()
  const { data, error, reload } = useLoad(() => loadLesson(id), id)

  if (error && !data) {
    return (
      <div className="container page">
        <AcademyOffline onRetry={reload} />
      </div>
    )
  }
  if (data && !data.lesson) return <NotFound />
  if (!data?.lesson) {
    return (
      <div className="container page">
        <Loading />
      </div>
    )
  }

  const { lesson, detail } = data
  const lessons = detail ? [...detail.lessons].sort((a, b) => a.order - b.order) : []
  const at = lessons.findIndex((l) => l.id === lesson.id)
  const prev = at > 0 ? lessons[at - 1] : null
  const next = at >= 0 && at < lessons.length - 1 ? lessons[at + 1] : null
  // The lesson's own cover, else its course's cover; no cover keeps the plain heading.
  const headStyle = coverStyle(lesson.cover) ?? coverStyle(detail?.course.cover)
  const courseLink = detail ? `/academy/course/${detail.course.slug}` : '/academy'

  return (
    <div className="container page page--narrow">
      <Breadcrumbs
        items={[
          { to: '/academy', label: t.academy.title },
          ...(detail ? [{ to: courseLink, label: text(detail.course.title) }] : []),
          { label: text(lesson.title) }
        ]}
      />
      <header className={cx('course-head', headStyle && 'has-banner course-head--banner')} style={headStyle}>
        <Heading level={1}>{text(lesson.title)}</Heading>
        <p className="acad-meta">
          {at >= 0 && <span>{t.academy.lesson.position(at + 1, lessons.length)}</span>}
          <span>{t.academy.minutes(lesson.minutes)}</span>
          {lesson.hasQuiz && <span className="tag acad-tag--quiz">{t.academy.course.quizTag}</span>}
        </p>
      </header>
      <AcademyDemoNotice />

      <Panel frame="kranox" className="acad-lesson">
        <LessonBody body={text(lesson.body)} />
      </Panel>

      <Activity lesson={lesson} courseLessonIds={lessons.map((l) => l.id)} />

      <p className="acad-check-link">
        <Link to="/academy/check">{t.academy.check.lessonLink}</Link>
      </p>

      <nav className="acad-pager" aria-label={t.academy.lesson.pagerLabel}>
        {prev ? (
          <Link to={`/academy/lesson/${prev.id}`} className="acad-pager__link">
            <span className="acad-pager__dir">{t.academy.lesson.previous}</span>
            <span>{text(prev.title)}</span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link to={`/academy/lesson/${next.id}`} className="acad-pager__link acad-pager__link--next">
            <span className="acad-pager__dir">{t.academy.lesson.next}</span>
            <span>{text(next.title)}</span>
          </Link>
        ) : (
          <Link to={courseLink} className="acad-pager__link acad-pager__link--next">
            <span className="acad-pager__dir">{t.academy.lesson.backToCourse}</span>
            <span>{detail ? text(detail.course.title) : t.academy.title}</span>
          </Link>
        )}
      </nav>
    </div>
  )
}

/** The part under the text: sign-in prompt, "finish lesson" button or the quiz. */
/** The events a finished lesson earns, plus the course when this was its last open lesson. */
function lessonEvents(lesson: Lesson, courseLessonIds: string[], progress: Progress, quiz: boolean) {
  const events: Array<readonly [XpKind, string]> = [['lesson', lesson.id]]
  if (quiz) events.push(['quiz', lesson.id])
  const done = new Set(progress.completedLessons)
  if (courseLessonIds.length > 0 && courseLessonIds.every((id) => done.has(id))) {
    events.push(['course', lesson.courseId])
  }
  return events
}

interface ActivityProps {
  lesson: Lesson
  /** Every lesson of the course; empty when the catalogue could not be read. */
  courseLessonIds: string[]
}

function Activity({ lesson, courseLessonIds }: ActivityProps) {
  const t = useT()
  const me = useSession()
  const bleeps = useBleeps<SoundName>()
  const progress = useProgress(lesson.courseId)
  const done = progress?.completedLessons.includes(lesson.id) ?? false
  const [busy, setBusy] = useState(false)

  if (!me) {
    return (
      <Panel frame="corners" className="acad-activity">
        <h2 className="side-title">{t.academy.lesson.signInTitle}</h2>
        <p>{lesson.hasQuiz ? t.academy.lesson.signInQuiz(lesson.quiz.length) : t.academy.lesson.signInBody}</p>
        <SignIn idPrefix="lesson" />
      </Panel>
    )
  }

  if (lesson.hasQuiz) return <Quiz lesson={lesson} courseLessonIds={courseLessonIds} done={done} />

  const finish = async () => {
    setBusy(true)
    try {
      const progress = await academyApi.completeLesson(lesson.id)
      bleeps.info?.play()
      showToast(t.academy.lesson.finished)
      void awardXpAll(t, lessonEvents(lesson, courseLessonIds, progress, false))
    } catch (err) {
      bleeps.error?.play()
      showToast(academyErrorText(t, err), 'error')
    }
    setBusy(false)
  }

  return (
    <Panel frame="corners" className="acad-activity">
      {done ? (
        <p className="acad-passed" role="status">
          <span className="tag acad-tag--done">{t.academy.course.done}</span> {t.academy.lesson.finished}
        </p>
      ) : (
        <Button tone="signal" disabled={busy} onClick={() => void finish()}>
          {t.academy.lesson.finish}
        </Button>
      )}
    </Panel>
  )
}

function Quiz({ lesson, courseLessonIds, done }: ActivityProps & { done: boolean }) {
  const t = useT()
  const text = useLocalized()
  const bleeps = useBleeps<SoundName>()
  const [answers, setAnswers] = useState<Array<number | null>>(() => lesson.quiz.map(() => null))
  const [result, setResult] = useState<QuizResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const resultRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (result) resultRef.current?.focus()
  }, [result])

  const choose = (q: number, option: number) => {
    setAnswers((prev) => prev.map((a, i) => (i === q ? option : a)))
    setError(null)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (answers.some((a) => a === null)) {
      setError(t.academy.lesson.answerAll)
      bleeps.error?.play()
      return
    }
    setBusy(true)
    try {
      const r = await academyApi.submitQuiz(lesson.id, answers as number[])
      setResult(r)
      setError(null)
      if (r.passed) {
        bleeps.info?.play()
        void awardXpAll(t, lessonEvents(lesson, courseLessonIds, r.progress, true))
      } else {
        bleeps.error?.play()
      }
    } catch (err) {
      setError(academyErrorText(t, err))
      bleeps.error?.play()
    }
    setBusy(false)
  }

  const retry = () => {
    setAnswers(lesson.quiz.map(() => null))
    setResult(null)
    setError(null)
  }

  return (
    <Panel frame="corners" className="acad-activity">
      <h2 className="side-title">{t.academy.lesson.quizTitle}</h2>
      <p>{t.academy.lesson.quizIntro(lesson.quiz.length, Math.round(QUIZ_PASS_RATIO * 100))}</p>
      {done && !result && (
        <p className="acad-passed" role="status">
          <span className="tag acad-tag--done">{t.academy.course.done}</span> {t.academy.lesson.alreadyPassed}
        </p>
      )}

      <form className="acad-quiz" onSubmit={(e) => void submit(e)} noValidate>
        {lesson.quiz.map((q, qi) => {
          const mark = result ? (result.correct[qi] ? 'is-right' : 'is-wrong') : undefined
          return (
            <fieldset key={q.id} className={cx('acad-question', mark)} disabled={!!result}>
              <legend>
                <span className="acad-question__num">{qi + 1}.</span> {text(q.prompt)}
              </legend>
              {result && (
                <p className="acad-question__verdict">
                  {result.correct[qi] ? t.academy.lesson.right : t.academy.lesson.wrong}
                </p>
              )}
              <div className="acad-choices">
                {q.options.map((o, oi) => (
                  <label key={oi} className={cx('acad-choice', answers[qi] === oi && 'is-on')}>
                    <input
                      type="radio"
                      name={`${lesson.id}-${q.id}`}
                      checked={answers[qi] === oi}
                      onChange={() => choose(qi, oi)}
                    />
                    <span>{text(o)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )
        })}

        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}

        {result ? (
          <div className={cx('acad-result', result.passed ? 'is-pass' : 'is-fail')} role="status">
            <h3 className="acad-result__title" tabIndex={-1} ref={resultRef}>
              {result.passed ? t.academy.lesson.passed : t.academy.lesson.failed}
            </h3>
            <p>{t.academy.lesson.score(result.score, result.total)}</p>
            {!result.passed && <p>{t.academy.lesson.failedHint}</p>}
            <div className="row-actions">
              <Button tone="signal" onClick={retry}>
                {result.passed ? t.academy.lesson.retake : t.academy.lesson.tryAgain}
              </Button>
            </div>
          </div>
        ) : (
          <div className="row-actions">
            <Button tone="signal" type="submit" disabled={busy}>
              {t.academy.lesson.submit}
            </Button>
          </div>
        )}
      </form>
    </Panel>
  )
}
