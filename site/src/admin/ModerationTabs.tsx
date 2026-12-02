import { type FormEvent, useState } from 'react'
import { useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { forumApi } from '../features/forum/api'
import { errorText, useLoad, useSession } from '../features/forum/hooks'
import { type AuditEntry, FORMER_MEMBER, ROLES, type Role } from '../features/forum/types'
import { useI18n, useT } from '../i18n'
import type { Messages } from '../i18n/en'
import { Link } from '../lib/router'
import { timeAgo } from '../lib/time'
import { showToast } from '../lib/toast'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'

function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const t = useT()
  return (
    <p className="status-line status-line--error" role="alert">
      {t.forum.loadFailed}{' '}
      <button type="button" className="text-button" onClick={onRetry}>
        {t.content.retry}
      </button>
    </p>
  )
}

// ---------- Reports ----------

export function ReportsTab() {
  const t = useT()
  const r = t.admin.reports
  const { locale } = useI18n()
  const bleeps = useBleeps<SoundName>()
  const { data, error, reload } = useLoad(() => forumApi.openReports(), 'reports')
  const [busy, setBusy] = useState<string | null>(null)

  const resolve = async (postId: string, hide: boolean) => {
    setBusy(postId)
    try {
      await forumApi.resolveReports(postId, hide)
      showToast(hide ? r.hidden : r.dismissed)
      bleeps.info?.play()
      reload()
    } catch (err) {
      showToast(errorText(t, err), 'error')
    }
    setBusy(null)
  }

  if (error) return <LoadFailed onRetry={reload} />
  if (!data) return null

  return (
    <div className="moderation">
      <p className="afield__hint">{r.lead}</p>
      {data.length === 0 ? (
        <p className="empty">{r.empty}</p>
      ) : (
        <ul className="report-list">
          {data.map((g) => {
            const name =
              g.author.id === FORMER_MEMBER.id ? t.forum.formerMember : (g.author.displayName ?? g.author.username)
            const reasons = [...new Set(g.reasons)]
            return (
              <Panel as="li" frame="corners" key={g.postId} className="report-card">
                <p className="report-card__meta">
                  <Link to={`/forum/thread/${g.threadId}`}>{g.threadTitle}</Link>
                  <span>{name}</span>
                  <span>{timeAgo(g.firstReportedAt, locale)}</span>
                  {g.hidden && <span className="tag tag--hidden">{t.forum.hiddenTag}</span>}
                </p>
                <blockquote className="report-card__body">{g.body.length > 400 ? `${g.body.slice(0, 400)}…` : g.body}</blockquote>
                <p className="report-card__reasons">
                  <span className="tag tag--danger">{r.count(g.reasons.length)}</span>
                  {reasons.join(' · ')}
                </p>
                <div className="editor__actions">
                  {!g.hidden && (
                    <Button tone="signal" size="small" disabled={busy === g.postId} onClick={() => void resolve(g.postId, true)}>
                      {r.hide}
                    </Button>
                  )}
                  <Button size="small" disabled={busy === g.postId} onClick={() => void resolve(g.postId, false)}>
                    {g.hidden ? r.close : r.keep}
                  </Button>
                </div>
              </Panel>
            )
          })}
        </ul>
      )}
    </div>
  )
}

// ---------- Members ----------

export function MembersTab() {
  const t = useT()
  const m = t.admin.members
  const me = useSession()
  const [query, setQuery] = useState('')
  const [term, setTerm] = useState('')
  const { data, error, reload } = useLoad(() => forumApi.members(term), `members:${term}`)
  const [busy, setBusy] = useState<string | null>(null)

  const search = (e: FormEvent) => {
    e.preventDefault()
    setTerm(query.trim())
  }

  const change = async (id: string, role: Role) => {
    setBusy(id)
    try {
      await forumApi.setRole(id, role)
      showToast(m.changed)
      reload()
    } catch (err) {
      showToast(errorText(t, err), 'error')
    }
    setBusy(null)
  }

  return (
    <div className="moderation">
      <p className="afield__hint">{m.lead}</p>
      <form className="collection__toolbar" onSubmit={search} role="search">
        <label className="sr-only" htmlFor="members-search">
          {t.admin.search}
        </label>
        <input
          id="members-search"
          className="input"
          type="search"
          placeholder={m.search}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button size="small" type="submit">
          {t.admin.search}
        </Button>
      </form>

      {error ? (
        <LoadFailed onRetry={reload} />
      ) : !data ? null : data.length === 0 ? (
        <p className="empty">{t.admin.noResults}</p>
      ) : (
        <ul className="rows members">
          {data.map((p) => {
            const name = p.displayName ?? p.username
            const self = p.id === me?.id
            return (
              <li key={p.id} className="row member">
                <span className="row__main member__who">
                  <Avatar name={name} url={p.avatarUrl} size="sm" />
                  <span className="row__text">
                    <span className="row__title">{name}</span>
                    <span className="row__meta">
                      @{p.username}
                      {self && ` · ${m.you}`}
                    </span>
                  </span>
                </span>
                <label className="sr-only" htmlFor={`role-${p.id}`}>
                  {m.role(name)}
                </label>
                <select
                  id={`role-${p.id}`}
                  className="input member__role"
                  value={p.role}
                  disabled={busy === p.id || self}
                  title={self ? m.selfHint : undefined}
                  onChange={(e) => void change(p.id, e.target.value as Role)}
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {m.roles[role]}
                    </option>
                  ))}
                </select>
              </li>
            )
          })}
        </ul>
      )}
      <p className="fineprint">{m.rolesHelp}</p>
    </div>
  )
}

// ---------- Log ----------

/** One log line in words. */
export function describeEntry(t: Messages, e: AuditEntry): string {
  const l = t.admin.log
  const d = e.detail
  const num = (k: string) => (typeof d[k] === 'number' ? (d[k] as number) : 0)
  switch (e.action) {
    case 'content.save':
      if (d.first === true) return l.contentFirst(t.admin.tabs[e.target] ?? e.target, typeof d.items === 'number' ? d.items : null)
      return l.contentSave(t.admin.tabs[e.target] ?? e.target, num('added'), num('changed'), num('removed'))
    case 'member.role':
      return l.role(e.target, t.admin.members.roles[String(d.from)] ?? String(d.from), t.admin.members.roles[String(d.to)] ?? String(d.to))
    case 'reports.close':
      return l.reportsClose(e.target, num('reports'), d.hidden === true)
    default: {
      const describe = (l.actions as Record<string, (target: string) => string>)[e.action]
      return describe ? describe(e.target) : `${e.action} ${e.target}`
    }
  }
}

export function LogTab() {
  const t = useT()
  const { locale } = useI18n()
  const { data, error, reload } = useLoad(() => forumApi.auditLog(100), 'log')

  if (error) return <LoadFailed onRetry={reload} />
  if (!data) return null

  return (
    <div className="moderation">
      <p className="afield__hint">{t.admin.log.lead}</p>
      {data.length === 0 ? (
        <p className="empty">{t.admin.log.empty}</p>
      ) : (
        <ol className="log">
          {data.map((e) => (
            <li key={e.id} className="log__row">
              <time dateTime={e.at} title={new Date(e.at).toLocaleString(locale)} className="log__time">
                {timeAgo(e.at, locale)}
              </time>
              <span className="log__who">{e.actor ? (e.actor.displayName ?? e.actor.username) : t.admin.log.system}</span>
              <span className="log__what">{describeEntry(t, e)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
