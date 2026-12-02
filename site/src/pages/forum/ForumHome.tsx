import { pick } from '../../content/types'
import { forumApi } from '../../features/forum/api'
import { useLoad, useSession } from '../../features/forum/hooks'
import { useI18n, useT } from '../../i18n'
import { Link } from '../../lib/router'
import { timeAgo } from '../../lib/time'
import { SignIn } from '../../station/SignIn'
import { Button } from '../../ui/Button'
import { Heading, Lead } from '../../ui/Heading'
import { Panel } from '../../ui/Panel'
import { DemoNotice, ForumOffline, HouseRules } from './shared'
import { ThreadList } from './ThreadList'

export function ForumHome() {
  const t = useT()
  const { locale } = useI18n()
  const me = useSession()
  const { data, error, reload } = useLoad(
    async () => ({ categories: await forumApi.categories(), latest: await forumApi.threads(undefined, 5) }),
    'forum-home'
  )

  return (
    <div className="container page">
      <Heading level={1}>{t.forum.title}</Heading>
      <Lead>{t.forum.lead}</Lead>
      <DemoNotice />
      {!!error && !data && <ForumOffline onRetry={reload} />}
      {!data && !error && (
        <p className="loading" role="status">
          {t.content.loading}
        </p>
      )}

      {data && (
        <div className="forum-grid">
          <Panel frame="kranox" className="categories">
            <h2 className="sr-only">{t.forum.categoriesLabel}</h2>
            <ul className="categories__list">
              {data.categories.map((c) => (
                <li key={c.slug}>
                  <Link to={`/forum/c/${c.slug}`} className="category">
                    <span className="category__name">{pick(c.name, locale)}</span>
                    <span className="category__desc">{pick(c.description, locale)}</span>
                    <span className="category__meta">
                      <span>{t.forum.threadCount(c.threadCount)}</span>
                      {c.lastActivityAt && <span>{t.forum.lastActivity(timeAgo(c.lastActivityAt, locale))}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>

          <aside className="forum-side">
            <Panel frame="corners">
              {me ? (
                <div className="side-actions">
                  <Button tone="signal" to="/forum/new">
                    {t.forum.newThread}
                  </Button>
                </div>
              ) : (
                <SignIn idPrefix="forum" />
              )}
            </Panel>
            <Panel frame="corners">
              <h2 className="side-title">{t.forum.latest}</h2>
              <ThreadList threads={data.latest} compact />
            </Panel>
            <HouseRules />
          </aside>
        </div>
      )}
    </div>
  )
}
