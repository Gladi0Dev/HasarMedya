import type { Profile, Thread } from '../../features/forum/types'
import { useI18n, useT } from '../../i18n'
import { Link } from '../../lib/router'
import { timeAgo } from '../../lib/time'
import { Avatar } from '../../ui/Avatar'
import { authorName } from './shared'

interface ThreadListProps {
  threads: Array<Thread & { author: Profile }>
  compact?: boolean
}

export function ThreadList({ threads, compact }: ThreadListProps) {
  const t = useT()
  const { locale } = useI18n()

  if (threads.length === 0) return <p className="empty">{t.forum.empty}</p>

  return (
    <ul className={compact ? 'threads threads--compact' : 'threads'}>
      {threads.map((th) => {
        const name = authorName(t, th.author)
        return (
          <li key={th.id} className="thread">
            <Link to={`/forum/thread/${th.id}`} className="thread__link">
              {!compact && <Avatar name={name} url={th.author.avatarUrl} size="sm" className="thread__avatar" />}
              <span className="thread__text">
                <span className="thread__title">
                  {th.pinned && <span className="tag tag--pin">{t.forum.pinned}</span>}
                  {th.hidden && <span className="tag tag--hidden">{t.forum.hiddenTag}</span>}
                  {th.title}
                </span>
                <span className="thread__meta">
                  <span className="thread__author">{name}</span>
                  {!compact && <span>{t.forum.replies(th.replyCount)}</span>}
                  <span>{timeAgo(th.lastActivityAt, locale)}</span>
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
