import { type FormEvent, useEffect, useState } from 'react'
import { useBleeps } from '@arwes/react'

import type { SoundName } from '../../config/sounds'
import { academyApi } from '../../features/academy/api'
import { academyErrorText } from '../../features/academy/hooks'
import {
  APPLICATION_LIMITS,
  type ApplicationProblem,
  type InstructorApplication,
  checkApplication
} from '../../features/academy/types'
import { useLoad, useSession, useSessionReady } from '../../features/forum/hooks'
import { useI18n, useT } from '../../i18n'
import { showToast } from '../../lib/toast'
import { SignIn } from '../../station/SignIn'
import { Button } from '../../ui/Button'
import { Heading, Lead } from '../../ui/Heading'
import { Panel } from '../../ui/Panel'
import { Breadcrumbs, PiiNotice, usePiiGuard } from '../forum/shared'
import { AcademyDemoNotice, Loading } from './shared'

const L = APPLICATION_LIMITS

/** `#/academy/apply`: a signed-in member asks to become an instructor and follows the answer. */
export function AcademyApply() {
  const t = useT()
  const a = t.academy.apply
  const me = useSession()
  const ready = useSessionReady()
  // The same member can have an older application; reload when who is signed in changes.
  const { data, error, reload } = useLoad(() => academyApi.myApplication(), `my-application:${me?.id ?? ''}`)

  // A decision made elsewhere (or in the admin panel of this demo) shows up without a reload.
  useEffect(() => academyApi.subscribe(reload), [reload])

  const isTeacher = me?.role === 'instructor' || me?.role === 'admin'
  const latest = data ?? null
  // Rejected: apply again. Approved but no longer an instructor (role changed since): apply again too.
  const canApply = !latest || latest.status === 'rejected' || (latest.status === 'approved' && me?.role === 'member')

  let body
  if (!ready) {
    body = <Loading />
  } else if (!me) {
    body = (
      <Panel frame="kranox">
        <h2 className="editor__title">{a.signIn}</h2>
        <SignIn idPrefix="apply" />
      </Panel>
    )
  } else if (isTeacher) {
    body = (
      <Panel frame="corners" tone="amber" className="demo-notice">
        <p>
          <strong>{a.alreadyTitle}</strong> {a.alreadyBody}
        </p>
        <div className="row-actions">
          <Button size="small" to="/academy">
            {a.backToAcademy}
          </Button>
        </div>
      </Panel>
    )
  } else if (error && data === undefined) {
    body = (
      <Panel frame="corners" tone="amber" className="demo-notice" role="alert">
        <p>{a.loadFailed}</p>
        <Button size="small" onClick={reload}>
          {t.content.retry}
        </Button>
      </Panel>
    )
  } else if (data === undefined) {
    body = <Loading />
  } else {
    body = (
      <>
        {latest && <StatusPanel application={latest} stale={latest.status === 'approved' && canApply} />}
        {canApply && <ApplyForm onSent={reload} />}
      </>
    )
  }

  return (
    <div className="container page page--narrow">
      <Breadcrumbs items={[{ to: '/academy', label: t.academy.title }, { label: a.crumb }]} />
      <Heading level={1}>{a.title}</Heading>
      <Lead>{a.lead}</Lead>
      <AcademyDemoNotice />
      {body}
    </div>
  )
}

/** What happened to the member's last application. */
function StatusPanel({ application, stale }: { application: InstructorApplication; stale: boolean }) {
  const t = useT()
  const a = t.academy.apply
  const { locale } = useI18n()
  const date = new Date(application.createdAt).toLocaleDateString(locale, { dateStyle: 'medium' })

  let title: string
  let text: string
  if (application.status === 'pending') {
    title = a.pending.title
    text = a.pending.body(date)
  } else if (application.status === 'approved') {
    title = a.approved.title
    text = stale ? a.approved.gone : a.approved.body
  } else {
    title = a.rejected.title
    text = a.rejected.body
  }

  return (
    <Panel frame="corners" tone={application.status === 'rejected' ? 'amber' : undefined} className="acad-apply__status">
      <h2 className="editor__title">{title}</h2>
      <p>{text}</p>
      <dl className="acad-apply__summary">
        <dt>{a.field}</dt>
        <dd>{application.field}</dd>
      </dl>
      {application.status === 'rejected' && application.note && (
        <p className="acad-apply__note">
          <strong>{a.rejected.note}:</strong> {application.note}
        </p>
      )}
    </Panel>
  )
}

function ApplyForm({ onSent }: { onSent: () => void }) {
  const t = useT()
  const a = t.academy.apply
  const bleeps = useBleeps<SoundName>()
  const [field, setField] = useState('')
  const [pitch, setPitch] = useState('')
  const [link, setLink] = useState('')
  const [problem, setProblem] = useState<ApplicationProblem | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const pii = usePiiGuard()

  const send = async () => {
    setBusy(true)
    setError(null)
    try {
      await academyApi.apply({ field, pitch, link: link.trim() || null })
      showToast(a.sent)
      bleeps.info?.play()
      onSent()
    } catch (err) {
      setError(academyErrorText(t, err))
      bleeps.error?.play()
      // 'already-pending' means the page was stale: reload so it shows the pending state.
      onSent()
    }
    setBusy(false)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found = checkApplication({ field, pitch, link })
    setProblem(found)
    if (found) {
      bleeps.error?.play()
      return
    }
    // Same personal-data check as the forum: ID, IBAN and card numbers stop it, e-mail and phone only warn.
    if (pii.check(`${field}\n${pitch}`)) void send()
    else bleeps.error?.play()
  }

  const message = (p: ApplicationProblem): string => {
    switch (p) {
      case 'field-short':
        return a.problems['field-short'](L.fieldMin)
      case 'field-long':
        return a.problems['field-long'](L.fieldMax)
      case 'pitch-short':
        return a.problems['pitch-short'](L.pitchMin)
      case 'pitch-long':
        return a.problems['pitch-long'](L.pitchMax)
      case 'link-invalid':
        return a.problems['link-invalid']
    }
  }
  const fieldProblem = problem === 'field-short' || problem === 'field-long' ? problem : null
  const pitchProblem = problem === 'pitch-short' || problem === 'pitch-long' ? problem : null
  const linkProblem = problem === 'link-invalid' ? problem : null

  return (
    <Panel frame="kranox" className="acad-apply__form">
      <form className="form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="apply-field" className="field__label">
            {a.field}
          </label>
          <input
            id="apply-field"
            className="input"
            value={field}
            maxLength={L.fieldMax}
            aria-invalid={fieldProblem ? true : undefined}
            aria-describedby="apply-field-hint"
            onChange={(e) => setField(e.target.value)}
          />
          <p id="apply-field-hint" className="afield__hint">
            {fieldProblem ? message(fieldProblem) : a.fieldHint}
          </p>
        </div>

        <div className="field">
          <label htmlFor="apply-pitch" className="field__label">
            {a.pitch}
          </label>
          <textarea
            id="apply-pitch"
            className="input textarea"
            rows={8}
            value={pitch}
            maxLength={L.pitchMax}
            aria-invalid={pitchProblem ? true : undefined}
            aria-describedby="apply-pitch-hint"
            onChange={(e) => setPitch(e.target.value)}
          />
          <p id="apply-pitch-hint" className="afield__hint">
            {pitchProblem ? message(pitchProblem) : a.pitchHint(L.pitchMin, L.pitchMax)} {a.count(pitch.trim().length, L.pitchMax)}
          </p>
        </div>

        <div className="field">
          <label htmlFor="apply-link" className="field__label">
            {a.link}
          </label>
          <input
            id="apply-link"
            className="input"
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="https://"
            value={link}
            maxLength={L.linkMax}
            aria-invalid={linkProblem ? true : undefined}
            aria-describedby="apply-link-hint"
            onChange={(e) => setLink(e.target.value)}
          />
          <p id="apply-link-hint" className="afield__hint">
            {linkProblem ? message(linkProblem) : a.linkHint}
          </p>
        </div>

        <p className="fineprint">{a.privacy}</p>

        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}

        {pii.warning && (
          <PiiNotice
            {...pii.warning}
            onEdit={pii.dismiss}
            onPostAnyway={() => {
              pii.approve(`${field}\n${pitch}`)
              void send()
            }}
          />
        )}

        <div className="row-actions">
          <Button tone="signal" type="submit" disabled={busy}>
            {busy ? a.sending : a.submit}
          </Button>
          <Button to="/academy">{t.forum.cancel}</Button>
        </div>
      </form>
    </Panel>
  )
}
