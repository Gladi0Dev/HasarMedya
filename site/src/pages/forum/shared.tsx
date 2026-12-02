import { useState } from 'react'

import { forumApi } from '../../features/forum/api'
import { resetDemo } from '../../features/forum/localApi'
import { BLOCKED_KINDS, type PiiKind, findPersonalData } from '../../features/forum/pii'
import { FORMER_MEMBER, type Profile } from '../../features/forum/types'
import { useT } from '../../i18n'
import type { Messages } from '../../i18n/en'
import { Link } from '../../lib/router'
import { Avatar } from '../../ui/Avatar'
import { Button } from '../../ui/Button'
import { Panel } from '../../ui/Panel'

export function authorName(t: Messages, profile: Profile): string {
  return profile.id === FORMER_MEMBER.id ? t.forum.formerMember : (profile.displayName ?? profile.username)
}

export function Author({ profile, withAvatar }: { profile: Profile; withAvatar?: boolean }) {
  const t = useT()
  const role = t.forum.roles[profile.role]
  const name = authorName(t, profile)
  return (
    <span className="author">
      {withAvatar && <Avatar name={name} url={profile.avatarUrl} size="sm" />}
      <span className="author__name">{name}</span>
      {role && <span className={`tag tag--${profile.role}`}>{role}</span>}
    </span>
  )
}

export function DemoNotice() {
  const t = useT()
  const [confirming, setConfirming] = useState(false)
  if (forumApi.mode !== 'demo') return null

  return (
    <Panel frame="corners" tone="amber" className="demo-notice">
      <p>
        <strong>{t.forum.demoTitle}</strong> {t.forum.demoBody}
      </p>
      {confirming ? (
        <div className="inline-confirm" role="group" aria-label={t.forum.reset}>
          <span>{t.forum.resetConfirm}</span>
          <button
            type="button"
            className="text-button text-button--danger"
            onClick={() => {
              resetDemo()
              window.location.reload()
            }}
          >
            {t.forum.resetYes}
          </button>
          <button type="button" className="text-button" onClick={() => setConfirming(false)}>
            {t.forum.cancel}
          </button>
        </div>
      ) : (
        <button type="button" className="text-button" onClick={() => setConfirming(true)}>
          {t.forum.reset}
        </button>
      )}
    </Panel>
  )
}

/** The forum server didn't answer (offline, or a paused Supabase project). */
export function ForumOffline({ onRetry }: { onRetry: () => void }) {
  const t = useT()
  return (
    <Panel frame="corners" tone="amber" className="demo-notice" role="alert">
      <p>
        <strong>{t.forum.offlineTitle}</strong> {t.forum.loadFailed}
      </p>
      <Button size="small" onClick={onRetry}>
        {t.content.retry}
      </Button>
    </Panel>
  )
}

export function HouseRules() {
  const t = useT()
  return (
    <Panel frame="corners">
      <h2 className="side-title">{t.forum.rulesTitle}</h2>
      <ol className="rules">
        {t.forum.rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ol>
    </Panel>
  )
}

export function Breadcrumbs({ items }: { items: Array<{ to?: string; label: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="crumbs">
      <ol>
        {items.map((it, i) => (
          <li key={i}>{it.to ? <Link to={it.to}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}</li>
        ))}
      </ol>
    </nav>
  )
}

/**
 * Personal-data check before posting. Returns what to show and whether the
 * post may go ahead. ID numbers, IBANs and card numbers block the post;
 * e-mail addresses and phone numbers need a second click ("Post anyway").
 */
export function usePiiGuard() {
  const [warning, setWarning] = useState<{ kinds: PiiKind[]; blocked: boolean } | null>(null)
  const [approved, setApproved] = useState<string | null>(null)

  /** True when the text may be posted now. */
  const check = (text: string): boolean => {
    const kinds = findPersonalData(text)
    if (kinds.length === 0) {
      setWarning(null)
      return true
    }
    const blocked = kinds.some((k) => BLOCKED_KINDS.includes(k))
    // The same text was already confirmed with "Post anyway".
    if (!blocked && approved === text) return true
    setWarning({ kinds, blocked })
    setApproved(null)
    return false
  }

  return {
    warning,
    check,
    approve: (text: string) => {
      setApproved(text)
      setWarning(null)
    },
    dismiss: () => setWarning(null),
    reset: () => {
      setWarning(null)
      setApproved(null)
    }
  }
}

export function PiiNotice({
  kinds,
  blocked,
  onEdit,
  onPostAnyway
}: {
  kinds: PiiKind[]
  blocked: boolean
  onEdit: () => void
  onPostAnyway: () => void
}) {
  const t = useT()
  const p = t.forum.pii
  const list = kinds.map((k) => p.kinds[k]).join(', ')
  return (
    <div className="pii" role="alert">
      <p className="pii__title">{blocked ? p.blockedTitle : p.warnTitle}</p>
      <p className="pii__body">{blocked ? p.blocked(list) : p.warn(list)}</p>
      <div className="row-actions">
        <Button size="small" onClick={onEdit}>
          {p.edit}
        </Button>
        {!blocked && (
          <Button size="small" tone="amber" onClick={onPostAnyway}>
            {p.postAnyway}
          </Button>
        )}
      </div>
    </div>
  )
}
