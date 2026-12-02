import { useState } from 'react'
import { useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { academyApi } from '../features/academy/api'
import { academyErrorText } from '../features/academy/hooks'
import { APPLICATION_LIMITS, type InstructorApplication, isHttpsLink } from '../features/academy/types'
import { useLoad } from '../features/forum/hooks'
import { useI18n, useT } from '../i18n'
import { timeAgo } from '../lib/time'
import { showToast } from '../lib/toast'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'

/** Instructor applications: the queue with approve / reject, and the latest decisions. */
export function ApplicationsTab() {
  const t = useT()
  const a = t.admin.applications
  const { locale } = useI18n()
  const bleeps = useBleeps<SoundName>()
  const pending = useLoad(() => academyApi.applications('pending'), 'applications:pending')
  const decided = useLoad(() => academyApi.applications('decided'), 'applications:decided')
  const [busy, setBusy] = useState<string | null>(null)
  // The application being rejected, with the note typed so far.
  const [rejecting, setRejecting] = useState<{ id: string; note: string } | null>(null)

  const reloadAll = () => {
    pending.reload()
    decided.reload()
  }

  const decide = async (id: string, approve: boolean, note?: string) => {
    setBusy(id)
    try {
      await academyApi.decideApplication(id, approve, note)
      showToast(approve ? a.approved : a.rejected)
      bleeps.info?.play()
      setRejecting(null)
    } catch (err) {
      showToast(academyErrorText(t, err), 'error')
      bleeps.error?.play()
    }
    // Reload either way: after a failure the list may have changed (someone else decided first).
    reloadAll()
    setBusy(null)
  }

  if (pending.error || decided.error) {
    return (
      <p className="status-line status-line--error" role="alert">
        {t.forum.loadFailed}{' '}
        <button type="button" className="text-button" onClick={reloadAll}>
          {t.content.retry}
        </button>
      </p>
    )
  }
  if (!pending.data || !decided.data) return null

  return (
    <div className="moderation">
      <p className="afield__hint">{a.lead}</p>

      <h3 className="afield__hint">{a.pendingTitle}</h3>
      {pending.data.length === 0 ? (
        <p className="empty">{a.empty}</p>
      ) : (
        <ul className="report-list">
          {pending.data.map((app) => {
            const name = app.applicant.name
            const open = rejecting?.id === app.id
            return (
              <Panel as="li" frame="corners" key={app.id} className="report-card">
                <p className="report-card__meta">
                  <strong>{name}</strong>
                  <span>{a.sent(timeAgo(app.createdAt, locale))}</span>
                </p>
                <p className="report-card__reasons">
                  <span className="tag">{a.field}</span>
                  {app.field}
                </p>
                <blockquote className="report-card__body app-pitch">{app.pitch}</blockquote>
                <ApplicationLink app={app} />
                {open && (
                  <div className="field">
                    <label className="field__label" htmlFor={`reject-note-${app.id}`}>
                      {a.noteLabel(name)}
                    </label>
                    <textarea
                      id={`reject-note-${app.id}`}
                      className="input textarea"
                      rows={3}
                      maxLength={APPLICATION_LIMITS.noteMax}
                      value={rejecting.note}
                      onChange={(e) => setRejecting({ id: app.id, note: e.target.value })}
                    />
                    <p className="afield__hint">{a.noteHint}</p>
                  </div>
                )}
                <div className="editor__actions">
                  {open ? (
                    <>
                      <Button
                        tone="amber"
                        size="small"
                        disabled={busy === app.id}
                        onClick={() => void decide(app.id, false, rejecting.note)}
                      >
                        {a.confirmReject}
                      </Button>
                      <Button size="small" disabled={busy === app.id} onClick={() => setRejecting(null)}>
                        {a.cancel}
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button tone="signal" size="small" disabled={busy === app.id} onClick={() => void decide(app.id, true)}>
                        {a.approve}
                      </Button>
                      <Button size="small" disabled={busy === app.id} onClick={() => setRejecting({ id: app.id, note: '' })}>
                        {a.reject}
                      </Button>
                    </>
                  )}
                </div>
              </Panel>
            )
          })}
        </ul>
      )}

      <h3 className="afield__hint">{a.historyTitle}</h3>
      {decided.data.length === 0 ? (
        <p className="empty">{a.historyEmpty}</p>
      ) : (
        <ul className="rows">
          {decided.data.slice(0, 10).map((app) => (
            <li key={app.id} className="row">
              <span className="row__main">
                <span className="row__text">
                  <span className="row__title">
                    {app.applicant.name} · {app.field}
                  </span>
                  <span className="row__meta">
                    {app.decidedAt ? a.decided(timeAgo(app.decidedAt, locale)) : ''}
                    {app.note ? ` · ${app.note}` : ''}
                  </span>
                </span>
              </span>
              <span className={app.status === 'rejected' ? 'tag tag--danger' : 'tag tag--instructor'}>{a.status[app.status]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** The portfolio address, as a link only when it really is https (the database enforces this too). */
function ApplicationLink({ app }: { app: InstructorApplication }) {
  const t = useT()
  if (!app.link) return null
  return (
    <p className="report-card__reasons">
      <span className="tag">{t.admin.applications.link}</span>
      {isHttpsLink(app.link) ? (
        <a href={app.link} target="_blank" rel="noopener noreferrer nofollow" className="app-link">
          {app.link}
        </a>
      ) : (
        <span className="app-link">{app.link}</span>
      )}
    </p>
  )
}
