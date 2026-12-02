import { type FormEvent, useState } from 'react'
import { useBleeps } from '@arwes/react'

import type { SoundName } from '../../config/sounds'
import { pick } from '../../content/types'
import { LIMITS, forumApi } from '../../features/forum/api'
import { errorText, useLoad, useSession } from '../../features/forum/hooks'
import { awardXp } from '../../features/xp/hooks'
import { useI18n, useT } from '../../i18n'
import { navigate } from '../../lib/router'
import { SignIn } from '../../station/SignIn'
import { Button } from '../../ui/Button'
import { Heading } from '../../ui/Heading'
import { Panel } from '../../ui/Panel'
import { Breadcrumbs, DemoNotice, PiiNotice, usePiiGuard } from './shared'

export function ForumNew({ slug }: { slug?: string }) {
  const t = useT()
  const { locale } = useI18n()
  const me = useSession()
  const bleeps = useBleeps<SoundName>()
  const { data: categories } = useLoad(() => forumApi.categories(), 'categories')
  const [category, setCategory] = useState(slug ?? '')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const pii = usePiiGuard()

  const send = async () => {
    setBusy(true)
    try {
      const thread = await forumApi.createThread({ category, title, body })
      bleeps.info?.play()
      void awardXp(t, 'thread', thread.id)
      navigate(`/forum/thread/${thread.id}`)
    } catch (err) {
      setError(errorText(t, err))
      bleeps.error?.play()
    }
    setBusy(false)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (pii.check(`${title}\n${body}`)) void send()
    else bleeps.error?.play()
  }

  return (
    <div className="container page page--narrow">
      <Breadcrumbs items={[{ to: '/forum', label: t.forum.title }, { label: t.forum.newThread }]} />
      <Heading level={1}>{t.forum.newThread}</Heading>
      <DemoNotice />

      <Panel frame="kranox">
        {!me ? (
          <SignIn idPrefix="new" />
        ) : (
          <form className="form" onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="new-category" className="field__label">
                {t.forum.category}
              </label>
              <select id="new-category" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">{t.forum.pickCategory}</option>
                {categories?.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {pick(c.name, locale)}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="new-title" className="field__label">
                {t.forum.threadTitle}
              </label>
              <input
                id="new-title"
                className="input"
                value={title}
                maxLength={LIMITS.titleMax}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t.forum.titlePlaceholder}
              />
            </div>

            <div className="field">
              <label htmlFor="new-body" className="field__label">
                {t.forum.message}
              </label>
              <textarea
                id="new-body"
                className="input textarea"
                rows={8}
                value={body}
                maxLength={LIMITS.bodyMax}
                onChange={(e) => setBody(e.target.value)}
              />
            </div>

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
                  pii.approve(`${title}\n${body}`)
                  void send()
                }}
              />
            )}

            <div className="row-actions">
              <Button tone="signal" type="submit" disabled={busy}>
                {t.forum.create}
              </Button>
              <Button to={slug ? `/forum/c/${slug}` : '/forum'}>{t.forum.cancel}</Button>
            </div>
          </form>
        )}
      </Panel>
    </div>
  )
}
