import { useEffect, useRef, useState } from 'react'
import { cx } from '@arwes/react'

import { academyApi } from '../features/academy/api'
import { academyErrorText, useLocalized } from '../features/academy/hooks'
import { AcademyError, type EditableCourse } from '../features/academy/types'
import { useLoad, useSession } from '../features/forum/hooks'
import { isAdmin } from '../features/forum/types'
import { useT } from '../i18n'
import { showToast } from '../lib/toast'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'
import { AcademyCourseForm } from './AcademyCourseForm'
import { AcademyLessonForm } from './AcademyLessonForm'
import '../styles/academy.css'
import '../styles/academy-admin.css'

type View =
  | { kind: 'course'; id: string | null; key: number }
  | { kind: 'lesson'; courseId: string; id: string | null; key: number }
  | null

/**
 * Academy editor: courses, their lessons and each lesson's quiz.
 * Who may edit what is decided by the data layer (admins everything, an instructor their own courses);
 * this screen only shows what the data layer returns.
 */
export function AcademyTab() {
  const t = useT()
  const a = t.admin.academy
  const text = useLocalized()
  const me = useSession()
  // Bumped after every change so the lists reload.
  const [rev, setRev] = useState(0)
  const courses = useLoad(() => academyApi.editableCourses(), `academy-admin:courses:${me?.id ?? ''}:${rev}`)
  const [view, setView] = useState<View>(null)
  const [dirty, setDirty] = useState(false)
  // What to do once the person agrees to drop unsaved changes.
  const [leave, setLeave] = useState<(() => void) | null>(null)
  const keyCounter = useRef(0)

  const bump = () => setRev((n) => n + 1)

  /** Runs `go` now, or after the person agrees to discard unsaved changes. */
  const guard = (go: () => void) => {
    if (dirty) setLeave(() => go)
    else go()
  }

  const open = (next: { kind: 'course'; id: string | null } | { kind: 'lesson'; courseId: string; id: string | null } | null) =>
    guard(() => {
      setDirty(false)
      setView(next && { ...next, key: ++keyCounter.current })
    })

  // While there are unsaved changes: ask before reloading or closing the page, and before any link
  // inside the app (the other admin tabs, the header) takes the person away.
  useEffect(() => {
    if (!dirty) return
    const beforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const link = (e.target as Element | null)?.closest?.('a[href^="#/"]')
      if (!link) return
      e.preventDefault()
      const href = link.getAttribute('href') ?? ''
      setLeave(() => () => {
        window.location.hash = href.slice(1)
      })
    }
    window.addEventListener('beforeunload', beforeUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', beforeUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [dirty])

  if (courses.error && !courses.data) {
    const refused = courses.error instanceof AcademyError && (courses.error.code === 'forbidden' || courses.error.code === 'sign-in')
    return (
      <div className="moderation">
        {academyApi.mode === 'demo' && <p className="afield__hint">{a.demoNote}</p>}
        <p className="status-line status-line--error" role="alert">
          {refused ? (
            a.noAccess
          ) : (
            <>
              {t.forum.loadFailed}{' '}
              <button type="button" className="text-button" onClick={courses.reload}>
                {t.content.retry}
              </button>
            </>
          )}
        </p>
      </div>
    )
  }
  if (!courses.data) return null

  const list = courses.data
  const nextPosition = list.reduce((max, c) => Math.max(max, c.position + 1), 0)
  const editing = view?.kind === 'course' ? view.id : view?.kind === 'lesson' ? view.courseId : null
  const currentCourse = view?.kind === 'course' && view.id ? list.find((c) => c.id === view.id) : undefined

  return (
    <div className="moderation academy-admin">
      <p className="afield__hint">{a.lead}</p>
      {academyApi.mode === 'demo' && <p className="afield__hint">{a.demoNote}</p>}

      {leave && (
        <div className="academy-admin__discard" role="alert">
          <span>{a.discard.question}</span>
          <button
            type="button"
            className="text-button text-button--danger"
            onClick={() => {
              const go = leave
              setLeave(null)
              setDirty(false)
              go()
            }}
          >
            {a.discard.yes}
          </button>
          <button type="button" className="text-button" onClick={() => setLeave(null)}>
            {a.discard.no}
          </button>
        </div>
      )}

      <div className="collection">
        <div className="collection__list">
          <div className="collection__toolbar">
            <h3 className="afield__hint">{a.coursesTitle}</h3>
            <Button size="small" tone="signal" onClick={() => open({ kind: 'course', id: null })}>
              {a.newCourse}
            </Button>
          </div>

          {list.length === 0 ? (
            <p className="empty">{a.empty}</p>
          ) : (
            <ul className="rows">
              {list.map((c) => (
                <li key={c.id} className={cx('row', editing === c.id && 'is-selected')}>
                  <button
                    type="button"
                    className="row__main"
                    aria-current={editing === c.id ? 'true' : undefined}
                    onClick={() => open({ kind: 'course', id: c.id })}
                  >
                    <span className="row__text">
                      <span className="row__title">{text(c.title)}</span>
                      <span className="row__meta">{courseMeta(c, t, isAdmin(me))}</span>
                    </span>
                  </button>
                  <span className={cx('tag', c.published && 'tag--instructor')}>{c.published ? a.status.published : a.status.draft}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="collection__editor">
          {view?.kind === 'course' && (
            <>
              <AcademyCourseForm
                key={view.key}
                initial={currentCourse ?? null}
                nextPosition={nextPosition}
                onSaved={(saved) => {
                  // A new course now has an id; the form keeps its state, so the key stays.
                  setView((v) => (v && v.kind === 'course' ? { ...v, id: saved.id } : v))
                  bump()
                }}
                onDeleted={() => {
                  setDirty(false)
                  setView(null)
                  bump()
                }}
                onDirty={setDirty}
              />
              {view.id ? (
                <LessonsPanel
                  courseId={view.id}
                  rev={rev}
                  onOpen={(lessonId) => open({ kind: 'lesson', courseId: view.id as string, id: lessonId })}
                  onChanged={bump}
                />
              ) : (
                <p className="afield__hint">{a.lessons.saveFirst}</p>
              )}
            </>
          )}
          {view?.kind === 'lesson' && (
            <AcademyLessonForm
              key={view.key}
              courseId={view.courseId}
              lessonId={view.id}
              onBack={() => open({ kind: 'course', id: view.courseId })}
              onSaved={bump}
              onDeleted={() => {
                setDirty(false)
                setView({ kind: 'course', id: view.courseId, key: ++keyCounter.current })
                bump()
              }}
              onDirty={setDirty}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function courseMeta(c: EditableCourse, t: ReturnType<typeof useT>, showOwner: boolean): string {
  const a = t.admin.academy
  const parts = [t.academy.levels[c.level], a.lessonCount(c.lessonCount), a.minutes(c.minutes)]
  if (showOwner && c.instructor.name) parts.push(a.by(c.instructor.name))
  return parts.join(' · ')
}

/** The lessons of one course, with up/down ordering and "New lesson". */
function LessonsPanel({
  courseId,
  rev,
  onOpen,
  onChanged
}: {
  courseId: string
  rev: number
  onOpen: (lessonId: string | null) => void
  onChanged: () => void
}) {
  const t = useT()
  const a = t.admin.academy
  const text = useLocalized()
  const lessons = useLoad(() => academyApi.editableLessons(courseId), `academy-admin:lessons:${courseId}:${rev}`)
  const [busy, setBusy] = useState(false)

  const move = async (index: number, delta: number) => {
    if (!lessons.data || busy) return
    const ids = lessons.data.map((l) => l.id)
    const [id] = ids.splice(index, 1)
    ids.splice(index + delta, 0, id)
    setBusy(true)
    try {
      await academyApi.reorderLessons(courseId, ids)
    } catch (err) {
      showToast(academyErrorText(t, err), 'error')
    }
    // Reload either way: after a failure the order on screen may no longer match the server.
    onChanged()
    setBusy(false)
  }

  if (lessons.error && !lessons.data) {
    return (
      <p className="status-line status-line--error" role="alert">
        {t.forum.loadFailed}{' '}
        <button type="button" className="text-button" onClick={lessons.reload}>
          {t.content.retry}
        </button>
      </p>
    )
  }
  if (!lessons.data) return null
  const items = lessons.data

  return (
    <Panel frame="corners" className="editor academy-admin__lessons">
      <div className="editor__head">
        <h2 className="editor__title">{a.lessons.title}</h2>
        <Button size="small" tone="signal" onClick={() => onOpen(null)}>
          {a.lessons.add}
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="empty">{a.lessons.empty}</p>
      ) : (
        <ol className="rows academy-admin__lesson-list">
          {items.map((l, i) => (
            <li key={l.id} className="row">
              <button type="button" className="row__main" onClick={() => onOpen(l.id)}>
                <span className="row__text">
                  <span className="row__title">
                    {l.order}. {text(l.title)}
                  </span>
                  <span className="row__meta">
                    {a.minutes(l.minutes)}
                    {l.hasQuiz ? ` · ${a.lessons.quiz}` : ''}
                  </span>
                </span>
              </button>
              <span className="row__order">
                <button
                  type="button"
                  className="icon-btn icon-btn--small"
                  title={t.admin.moveUp}
                  disabled={i === 0 || busy}
                  onClick={() => void move(i, -1)}
                >
                  <span aria-hidden="true">↑</span>
                  <span className="sr-only">{t.admin.moveUp}</span>
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn--small"
                  title={t.admin.moveDown}
                  disabled={i === items.length - 1 || busy}
                  onClick={() => void move(i, 1)}
                >
                  <span aria-hidden="true">↓</span>
                  <span className="sr-only">{t.admin.moveDown}</span>
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}
