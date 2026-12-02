import { type FormEvent, useState } from 'react'
import { cx, useBleeps } from '@arwes/react'

import type { SoundName } from '../../config/sounds'
import { pick } from '../../content/types'
import { LIMITS, forumApi } from '../../features/forum/api'
import { errorText, useLoad, useSession } from '../../features/forum/hooks'
import { isModerator } from '../../features/forum/types'
import { awardXp } from '../../features/xp/hooks'
import { useI18n, useT } from '../../i18n'
import { timeAgo } from '../../lib/time'
import { showToast } from '../../lib/toast'
import { SignIn } from '../../station/SignIn'
import { Button } from '../../ui/Button'
import { Heading } from '../../ui/Heading'
import { Panel } from '../../ui/Panel'
import { NotFound } from '../NotFound'
import { Author, Breadcrumbs, DemoNotice, ForumOffline, PiiNotice, usePiiGuard } from './shared'

export function ForumThread({ id }: { id: string }) {
  const t = useT()
  const { locale } = useI18n()
  const me = useSession()
  const mod = isModerator(me)
  const bleeps = useBleeps<SoundName>()
  const { data, error: loadError, reload } = useLoad(async () => {
    const detail = await forumApi.thread(id)
    const category = detail ? await forumApi.category(detail.thread.category) : null
    return { detail, category }
    // Moderators see hidden posts, so signing in or out reloads the thread.
  }, `${id}:${me?.id ?? ''}:${me?.role ?? ''}`)
  const [reply, setReply] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [reported, setReported] = useState<Set<string>>(new Set())
  const [reporting, setReporting] = useState<string | null>(null)
  const [reason, setReason] = useState(t.forum.reasons[0])
  const pii = usePiiGuard()

  if (loadError && !data) {
    return (
      <div className="container page">
        <ForumOffline onRetry={reload} />
      </div>
    )
  }
  if (data && !data.detail) return <NotFound />
  if (!data?.detail) {
    return (
      <div className="container page">
        <p className="loading" role="status">
          {t.content.loading}
        </p>
      </div>
    )
  }
  const { thread, posts } = data.detail

  const send = async () => {
    setBusy(true)
    try {
      const post = await forumApi.reply(thread.id, reply)
      setReply('')
      setError(null)
      pii.reset()
      bleeps.info?.play()
      showToast(t.forum.replyPosted)
      void awardXp(t, 'reply', post.id)
      reload()
    } catch (err) {
      setError(errorText(t, err))
      bleeps.error?.play()
    }
    setBusy(false)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (pii.check(reply)) void send()
    else bleeps.error?.play()
  }

  const sendReport = async (e: FormEvent, postId: string) => {
    e.preventDefault()
    try {
      await forumApi.report(postId, reason)
      setReported((prev) => new Set(prev).add(postId))
      setReporting(null)
    } catch (err) {
      showToast(errorText(t, err), 'error')
    }
  }

  /** Runs a moderator action, then reloads the thread. */
  const moderate = async (action: () => Promise<void>, done: string) => {
    try {
      await action()
      showToast(done)
      reload()
    } catch (err) {
      showToast(errorText(t, err), 'error')
    }
  }

  return (
    <div className="container page">
      <Breadcrumbs
        items={[
          { to: '/forum', label: t.forum.title },
          ...(data.category ? [{ to: `/forum/c/${data.category.slug}`, label: pick(data.category.name, locale) }] : []),
          { label: thread.title }
        ]}
      />
      <Heading level={1} className="thread-title">
        {thread.title}
      </Heading>
      <DemoNotice />

      {mod && (
        <div className="modbar" role="group" aria-label={t.forum.mod.tools}>
          <span className="modbar__label">{t.forum.mod.tools}</span>
          {thread.pinned && <span className="tag tag--pin">{t.forum.pinned}</span>}
          {thread.hidden && <span className="tag tag--hidden">{t.forum.hiddenTag}</span>}
          <button
            type="button"
            className="text-button"
            onClick={() =>
              void moderate(
                () => forumApi.setThreadFlags(thread.id, { pinned: !thread.pinned }),
                thread.pinned ? t.forum.mod.unpinned : t.forum.mod.pinned
              )
            }
          >
            {thread.pinned ? t.forum.mod.unpin : t.forum.mod.pin}
          </button>
          <button
            type="button"
            className="text-button text-button--danger"
            onClick={() =>
              void moderate(
                () => forumApi.setThreadFlags(thread.id, { hidden: !thread.hidden }),
                thread.hidden ? t.forum.mod.threadShown : t.forum.mod.threadHidden
              )
            }
          >
            {thread.hidden ? t.forum.mod.showThread : t.forum.mod.hideThread}
          </button>
        </div>
      )}

      <ol className="posts">
        {posts.map((p, i) => (
          <Panel as="li" frame={i === 0 ? 'nefrex' : 'corners'} key={p.id} className={cx('post', p.hidden && 'is-hidden')}>
            <header className="post__head">
              <span className="post__who">
                <Author profile={p.author} withAvatar />
                {p.hidden && <span className="tag tag--hidden">{t.forum.hiddenTag}</span>}
              </span>
              <time dateTime={p.createdAt} title={new Date(p.createdAt).toLocaleString(locale)}>
                {timeAgo(p.createdAt, locale)}
              </time>
            </header>
            <div className="post__body">{p.body}</div>
            {me && (
              <footer className="post__foot">
                {mod && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      void moderate(
                        () => forumApi.setPostHidden(p.id, !p.hidden),
                        p.hidden ? t.forum.mod.postShown : t.forum.mod.postHidden
                      )
                    }
                  >
                    {p.hidden ? t.forum.mod.showPost : t.forum.mod.hidePost}
                  </button>
                )}
                {p.authorId === me.id ? null : reported.has(p.id) ? (
                  <span className="post__reported">{t.forum.reported}</span>
                ) : reporting === p.id ? (
                  <form className="report" onSubmit={(e) => void sendReport(e, p.id)}>
                    <label htmlFor={`reason-${p.id}`} className="sr-only">
                      {t.forum.reportReason}
                    </label>
                    <select
                      id={`reason-${p.id}`}
                      className="input report__select"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    >
                      {t.forum.reasons.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                    <button type="submit" className="text-button text-button--danger">
                      {t.forum.report}
                    </button>
                    <button type="button" className="text-button" onClick={() => setReporting(null)}>
                      {t.forum.cancel}
                    </button>
                  </form>
                ) : (
                  <button type="button" className="text-button" onClick={() => setReporting(p.id)}>
                    {t.forum.report}
                  </button>
                )}
              </footer>
            )}
          </Panel>
        ))}
      </ol>

      <Panel frame="kranox" className="reply">
        {me ? (
          <form onSubmit={submit} noValidate>
            <label htmlFor="reply-body" className="field__label">
              {t.forum.reply}
            </label>
            <textarea
              id="reply-body"
              className="input textarea"
              rows={5}
              value={reply}
              maxLength={LIMITS.bodyMax}
              onChange={(e) => setReply(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'reply-error' : undefined}
            />
            {error && (
              <p className="field__error" id="reply-error" role="alert">
                {error}
              </p>
            )}
            {pii.warning && (
              <PiiNotice
                {...pii.warning}
                onEdit={pii.dismiss}
                onPostAnyway={() => {
                  pii.approve(reply)
                  void send()
                }}
              />
            )}
            <div className="row-actions">
              <Button tone="signal" type="submit" disabled={busy}>
                {t.forum.sendReply}
              </Button>
            </div>
          </form>
        ) : (
          <SignIn idPrefix="thread" />
        )}
      </Panel>
    </div>
  )
}
