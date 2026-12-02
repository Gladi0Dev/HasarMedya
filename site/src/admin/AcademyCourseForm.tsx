import { useEffect, useRef, useState } from 'react'
import { cx, useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { academyApi } from '../features/academy/api'
import { academyErrorText } from '../features/academy/hooks'
import {
  COURSE_LEVELS,
  type CourseInput,
  type CourseLevel,
  type EditableCourse,
  EDIT_LIMITS,
  checkCourse
} from '../features/academy/types'
import { useT } from '../i18n'
import { showToast } from '../lib/toast'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'
import { CoverField, Pair } from './academyFields'
import { courseProblemText } from './academyText'
import { ConfirmButton, Field, TextInput, slugify } from './fields'

interface Draft {
  slug: string
  title: { tr: string; en: string }
  summary: { tr: string; en: string }
  level: CourseLevel
  position: string
  published: boolean
  cover: string
}

const toDraft = (c: EditableCourse | null, position: number): Draft => ({
  slug: c?.slug ?? '',
  title: { tr: c?.title.tr ?? '', en: c?.title.en ?? '' },
  summary: { tr: c?.summary.tr ?? '', en: c?.summary.en ?? '' },
  level: c?.level ?? 'beginner',
  position: String(c?.position ?? position),
  published: c?.published ?? false,
  cover: c?.cover ?? ''
})

interface Props {
  /** The course being edited; null for a new one. Only read when the form opens. */
  initial: EditableCourse | null
  /** Suggested order for a new course (after the last one). */
  nextPosition: number
  onSaved: (course: EditableCourse) => void
  onDeleted: () => void
  onDirty: (dirty: boolean) => void
}

/** Create or edit a course: address, titles, summary, level, order and publishing. */
export function AcademyCourseForm({ initial, nextPosition, onSaved, onDeleted, onDirty }: Props) {
  const t = useT()
  const a = t.admin.academy
  const bleeps = useBleeps<SoundName>()
  // After the first save a new course has an id, and further saves update it.
  const [id, setId] = useState(initial?.id)
  const [draft, setDraft] = useState(() => toDraft(initial, nextPosition))
  const [baseline, setBaseline] = useState(() => JSON.stringify(toDraft(initial, nextPosition)))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  // The address follows the English title until the person edits it by hand.
  const slugTouched = useRef(Boolean(initial))

  const dirty = JSON.stringify(draft) !== baseline
  useEffect(() => onDirty(dirty), [dirty])

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  const setTitle = (title: Draft['title']) =>
    setDraft((d) => ({
      ...d,
      title,
      slug: slugTouched.current ? d.slug : slugify(title.en).slice(0, EDIT_LIMITS.slugMax).replace(/-$/, '')
    }))

  const fail = (message: string) => {
    setError(message)
    showToast(message, 'error')
    bleeps.error?.play()
  }

  const save = async (published: boolean) => {
    if (busy) return
    const trimmed = draft.position.trim()
    const input: CourseInput = {
      id,
      slug: draft.slug.trim(),
      title: draft.title,
      summary: draft.summary,
      level: draft.level,
      published,
      position: trimmed === '' ? Number.NaN : Number(trimmed),
      cover: draft.cover.trim()
    }
    const problem = checkCourse(input)
    if (problem) return fail(courseProblemText(t, problem))

    setBusy(true)
    setError(null)
    try {
      const saved = await academyApi.saveCourse(input)
      const next = toDraft(saved, nextPosition)
      setId(saved.id)
      // A cover the database could not store stays in the form (and the form stays "changed").
      setDraft(saved.coverUnsaved ? { ...next, cover: draft.cover } : next)
      setBaseline(JSON.stringify(next))
      bleeps.info?.play()
      showToast(published === draft.published ? a.course.saved : published ? a.course.published : a.course.unpublished)
      // The live database may not have the covers column yet: the rest was saved, so say what is missing.
      if (saved.coverUnsaved) showToast(t.covers.unsaved, 'error')
      onSaved(saved)
    } catch (err) {
      fail(academyErrorText(t, err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!id || busy) return
    setBusy(true)
    try {
      await academyApi.deleteCourse(id)
      showToast(a.course.deleted)
      onDeleted()
    } catch (err) {
      fail(academyErrorText(t, err))
      setBusy(false)
    }
  }

  return (
    <Panel frame="kranox" className="editor">
      <div className="editor__head">
        <h2 className="editor__title">{id ? draft.title.tr || draft.title.en : a.course.newTitle}</h2>
        {id && <span className={cx('tag', draft.published && 'tag--instructor')}>{draft.published ? a.status.published : a.status.draft}</span>}
      </div>

      <form
        className="form-grid"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void save(draft.published)
        }}
      >
        <Pair id="academy-course-title" legend={a.course.title} value={draft.title} onChange={setTitle} />
        <TextInput
          id="academy-course-slug"
          label={a.course.slug}
          hint={a.course.slugHint}
          value={draft.slug}
          onChange={(v) => {
            slugTouched.current = true
            set('slug', v.toLowerCase())
          }}
        />
        <Pair id="academy-course-summary" legend={a.course.summary} value={draft.summary} multiline onChange={(v) => set('summary', v)} />
        <CoverField id="academy-course-cover" value={draft.cover} onChange={(v) => set('cover', v)} />
        <div className="acad-admin__pair">
          <Field id="academy-course-level" label={a.course.level}>
            <select id="academy-course-level" className="input" value={draft.level} onChange={(e) => set('level', e.target.value as CourseLevel)}>
              {COURSE_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {t.academy.levels[l]}
                </option>
              ))}
            </select>
          </Field>
          <TextInput
            id="academy-course-position"
            label={a.course.position}
            hint={a.course.positionHint}
            type="number"
            min={0}
            max={EDIT_LIMITS.positionMax}
            value={draft.position}
            onChange={(v) => set('position', v)}
          />
        </div>

        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}
        <p className="afield__hint">{a.course.publishHint}</p>
        <div className="editor__actions">
          <Button tone="signal" type="submit" disabled={busy}>
            {busy ? t.admin.saving : a.course.save}
          </Button>
          <Button disabled={busy} onClick={() => void save(!draft.published)}>
            {draft.published ? a.course.unpublish : a.course.publish}
          </Button>
          {id && (
            <ConfirmButton
              label={t.admin.delete}
              question={a.course.deleteConfirm}
              yes={t.admin.deleteYes}
              no={t.admin.cancel}
              onConfirm={() => void remove()}
              confirming={confirmDelete}
              setConfirming={setConfirmDelete}
            />
          )}
        </div>
      </form>
    </Panel>
  )
}
