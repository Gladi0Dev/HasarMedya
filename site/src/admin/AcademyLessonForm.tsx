import { useEffect, useRef, useState } from 'react'
import { useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { MAX_BYTES, MediaError, acceptFor, canUpload, uploadMedia } from '../content/media'
import { academyApi } from '../features/academy/api'
import { academyErrorText } from '../features/academy/hooks'
import { EDIT_LIMITS, type LessonEdit, type LessonInput, type QuestionInput, checkLesson } from '../features/academy/types'
import { useLoad } from '../features/forum/hooks'
import { useI18n, useT } from '../i18n'
import { showToast } from '../lib/toast'
import { LessonBody } from '../pages/academy/LessonBody'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'
import { CoverField, Pair } from './academyFields'
import { lessonProblemText } from './academyText'
import { AcademyQuizEditor } from './AcademyQuizEditor'
import { Chips, ConfirmButton, TextInput } from './fields'
import { insertImageLine } from './lessonText'

type Lang = 'tr' | 'en'

interface Draft {
  title: { tr: string; en: string }
  body: { tr: string; en: string }
  minutes: string
  cover: string
  quiz: QuestionInput[]
}

const blank = (): Draft => ({ title: { tr: '', en: '' }, body: { tr: '', en: '' }, minutes: '5', cover: '', quiz: [] })

const toDraft = (l: LessonEdit): Draft => ({
  title: { ...l.title },
  body: { ...l.body },
  minutes: String(l.minutes),
  cover: l.cover ?? '',
  quiz: l.quiz.map((q) => ({ prompt: { ...q.prompt }, options: q.options.map((o) => ({ ...o })), correct: q.correct }))
})

interface Props {
  courseId: string
  /** The lesson to edit; null adds a new one at the end of the course. */
  lessonId: string | null
  onBack: () => void
  onSaved: (lesson: LessonEdit) => void
  onDeleted: () => void
  onDirty: (dirty: boolean) => void
}

/** Loads the lesson (with its answer key) and hands it to the editor. */
export function AcademyLessonForm(props: Props) {
  const t = useT()
  const { data, error, reload } = useLoad(
    () => (props.lessonId ? academyApi.lessonForEdit(props.lessonId) : Promise.resolve(null)),
    `academy-admin:lesson:${props.lessonId ?? 'new'}`
  )

  if (error && data === undefined) {
    return (
      <p className="status-line status-line--error" role="alert">
        {academyErrorText(t, error)}{' '}
        <button type="button" className="text-button" onClick={reload}>
          {t.content.retry}
        </button>
      </p>
    )
  }
  if (data === undefined) {
    return (
      <p className="loading" role="status">
        {t.admin.academy.lesson.loading}
      </p>
    )
  }
  return <LessonEditor {...props} initial={data} />
}

function LessonEditor({ courseId, initial, onBack, onSaved, onDeleted, onDirty }: Props & { initial: LessonEdit | null }) {
  const t = useT()
  const a = t.admin.academy
  const { locale } = useI18n()
  const bleeps = useBleeps<SoundName>()
  // After the first save a new lesson has an id, and further saves update it.
  const [id, setId] = useState(initial?.id)
  const [draft, setDraft] = useState<Draft>(() => (initial ? toDraft(initial) : blank()))
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial ? toDraft(initial) : blank()))
  const [lang, setLang] = useState<Lang>(locale === 'en' ? 'en' : 'tr')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [imageError, setImageError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  // Where to put the cursor after an image line went in.
  const cursorAfter = useRef<number | null>(null)

  const dirty = JSON.stringify(draft) !== baseline
  useEffect(() => onDirty(dirty), [dirty])

  useEffect(() => {
    const el = bodyRef.current
    if (!el || cursorAfter.current === null) return
    el.focus()
    el.setSelectionRange(cursorAfter.current, cursorAfter.current)
    cursorAfter.current = null
  }, [draft.body])

  const fail = (message: string) => {
    setError(message)
    showToast(message, 'error')
    bleeps.error?.play()
  }

  const save = async () => {
    if (busy) return
    const trimmed = draft.minutes.trim()
    const input: LessonInput = {
      id,
      courseId,
      title: draft.title,
      body: draft.body,
      minutes: trimmed === '' ? Number.NaN : Number(trimmed),
      cover: draft.cover.trim(),
      quiz: draft.quiz
    }
    const problem = checkLesson(input)
    if (problem) return fail(lessonProblemText(t, problem))

    setBusy(true)
    setError(null)
    try {
      const saved = await academyApi.saveLesson(input)
      const next = toDraft(saved)
      setId(saved.id)
      // A cover the database could not store stays in the form (and the form stays "changed").
      setDraft(saved.coverUnsaved ? { ...next, cover: draft.cover } : next)
      setBaseline(JSON.stringify(next))
      bleeps.info?.play()
      showToast(a.lesson.saved)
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
      await academyApi.deleteLesson(id)
      showToast(a.lesson.deleted)
      onDeleted()
    } catch (err) {
      fail(academyErrorText(t, err))
      setBusy(false)
    }
  }

  const addImage = async (file: File | undefined) => {
    if (!file) return
    // The image goes where the cursor was when the file was picked, in the language being edited.
    const at = bodyRef.current?.selectionStart ?? draft.body[lang].length
    const target = lang
    setUploading(true)
    setImageError(null)
    try {
      const src = await uploadMedia(file, 'academy', 'image')
      setDraft((d) => {
        const done = insertImageLine(d.body[target], at, src)
        cursorAfter.current = done.cursor
        return { ...d, body: { ...d.body, [target]: done.text } }
      })
      showToast(a.lesson.imageAdded)
    } catch (err) {
      const code = err instanceof MediaError ? err.code : 'failed'
      // Only admins may upload on the live site, so always point to the paste route too.
      setImageError(`${t.admin.media.errors[code](MAX_BYTES.image)} ${a.lesson.imageHint}`)
      bleeps.error?.play()
    } finally {
      setUploading(false)
    }
  }

  const text = draft.body[lang]

  return (
    <Panel frame="kranox" className="editor">
      <div className="editor__head">
        <h2 className="editor__title">{id ? draft.title.tr || draft.title.en : a.lesson.newTitle}</h2>
        <button type="button" className="text-button" onClick={onBack}>
          {a.lesson.back}
        </button>
      </div>

      <form
        className="form-grid"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <Pair id="academy-lesson-title" legend={a.lesson.title} value={draft.title} onChange={(title) => setDraft((d) => ({ ...d, title }))} />
        <TextInput
          id="academy-lesson-minutes"
          label={a.lesson.minutes}
          hint={a.lesson.minutesHint}
          type="number"
          min={EDIT_LIMITS.minutesMin}
          max={EDIT_LIMITS.minutesMax}
          value={draft.minutes}
          onChange={(minutes) => setDraft((d) => ({ ...d, minutes }))}
        />
        <CoverField id="academy-lesson-cover" value={draft.cover} note={t.covers.lessonFallback} onChange={(cover) => setDraft((d) => ({ ...d, cover }))} />

        <div className="acad-admin__body">
          <Chips<Lang>
            legend={a.lesson.editingLanguage}
            single
            options={[
              { value: 'tr', label: t.admin.turkish },
              { value: 'en', label: t.admin.english }
            ]}
            selected={[lang]}
            onChange={([next]) => setLang(next)}
          />
          <div className="afield">
            <label htmlFor="academy-lesson-body" className="field__label">
              {a.lesson.body} ({lang === 'tr' ? t.admin.turkish : t.admin.english})
            </label>
            <textarea
              id="academy-lesson-body"
              ref={bodyRef}
              lang={lang}
              className="input textarea acad-admin__textarea"
              rows={14}
              value={text}
              aria-describedby="academy-lesson-body-hint"
              onChange={(e) => {
                const value = e.target.value
                setDraft((d) => ({ ...d, body: { ...d.body, [lang]: value } }))
              }}
            />
            <p className="afield__hint" id="academy-lesson-body-hint">
              {a.lesson.bodyHint}
            </p>
          </div>
          {canUpload && (
            <div className="media-input__row">
              <label className={uploading ? 'btn-file is-busy' : 'btn-file'}>
                <input
                  type="file"
                  accept={acceptFor('image')}
                  disabled={uploading}
                  onChange={(e) => {
                    void addImage(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
                {uploading ? a.lesson.uploading : a.lesson.addImage}
              </label>
            </div>
          )}
          {imageError && (
            <p className="field__error" role="alert">
              {imageError}
            </p>
          )}

          <section className="acad-admin__preview" aria-label={a.lesson.preview}>
            <h3 className="afield__hint">{a.lesson.preview}</h3>
            {text.trim() ? <LessonBody body={text} /> : <p className="empty">{a.lesson.previewEmpty}</p>}
          </section>
        </div>

        <AcademyQuizEditor idPrefix="academy-lesson" value={draft.quiz} onChange={(quiz) => setDraft((d) => ({ ...d, quiz }))} />

        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}
        <div className="editor__actions">
          <Button tone="signal" type="submit" disabled={busy}>
            {busy ? t.admin.saving : a.lesson.save}
          </Button>
          {id && (
            <ConfirmButton
              label={t.admin.delete}
              question={a.lesson.deleteConfirm}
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
