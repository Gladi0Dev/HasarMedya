import { pick } from '../../content/types'
import { forumApi } from '../../features/forum/api'
import { useLoad, useSession } from '../../features/forum/hooks'
import { useI18n, useT } from '../../i18n'
import { Button } from '../../ui/Button'
import { Heading, Lead } from '../../ui/Heading'
import { Panel } from '../../ui/Panel'
import { NotFound } from '../NotFound'
import { Breadcrumbs, DemoNotice, ForumOffline } from './shared'
import { ThreadList } from './ThreadList'

export function ForumCategory({ slug }: { slug: string }) {
  const t = useT()
  const { locale } = useI18n()
  const me = useSession()
  const { data, error, reload } = useLoad(
    async () => ({ category: await forumApi.category(slug), threads: await forumApi.threads(slug) }),
    slug
  )

  if (error && !data) {
    return (
      <div className="container page">
        <ForumOffline onRetry={reload} />
      </div>
    )
  }
  if (data && !data.category) return <NotFound />
  if (!data?.category) {
    return (
      <div className="container page">
        <p className="loading" role="status">
          {t.content.loading}
        </p>
      </div>
    )
  }
  const { category, threads } = data

  return (
    <div className="container page">
      <Breadcrumbs items={[{ to: '/forum', label: t.forum.title }, { label: pick(category.name, locale) }]} />
      <Heading level={1}>{pick(category.name, locale)}</Heading>
      <Lead>{pick(category.description, locale)}</Lead>
      <DemoNotice />

      <div className="toolbar">
        <Button tone="signal" to={`/forum/new/${category.slug}`}>
          {t.forum.newThread}
        </Button>
        {!me && <span className="toolbar__hint">{t.forum.signInHint}</span>}
      </div>

      <Panel frame="kranox">
        <ThreadList threads={threads} />
      </Panel>
    </div>
  )
}
