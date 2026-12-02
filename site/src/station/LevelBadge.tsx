import { cx } from '@arwes/react'

import { RANK_FLOORS } from '../features/xp/level'
import { useLevel } from '../features/xp/hooks'
import { useSession } from '../features/forum/hooks'
import { useT } from '../i18n'
import { Link } from '../lib/router'

interface LevelBadgeProps {
  /** compact: rank letter, level and a thin bar (status bar). wide: the full readout (crew panel). */
  variant?: 'compact' | 'wide'
  className?: string
}

/**
 * Rank letter, level and progress to the next level. Renders nothing when signed out.
 * The compact one (status bar) is a link to the member's profile page.
 */
export function LevelBadge({ variant = 'compact', className }: LevelBadgeProps) {
  const t = useT()
  const me = useSession()
  const { xp, level, rank, current, needed } = useLevel()
  if (!me) return null

  const title = t.xp.ranks[rank]
  const ratio = needed > 0 ? Math.min(1, current / needed) : 0
  const label = t.xp.badgeLabel(title, level, xp)
  const classes = cx('level-badge', `level-badge--${variant}`, `rank-${rank.toLowerCase()}`, className)
  const inner = (
    <>
      <span className="level-badge__rank" aria-hidden="true">
        {rank}
      </span>
      <span className="level-badge__level" aria-hidden="true">
        {t.xp.level(level)}
      </span>
      <span className="level-badge__bar" aria-hidden="true">
        <span style={{ transform: `scaleX(${ratio})` }} />
      </span>
    </>
  )

  if (variant === 'compact') {
    return (
      <Link to="/profile" className={cx(classes, 'level-badge--link')} aria-label={`${label}. ${t.profile.open}`} title={label}>
        {inner}
      </Link>
    )
  }
  return (
    <span className={classes} role="img" aria-label={label} title={label}>
      {inner}
    </span>
  )
}

/** The wide readout for the crew panel: title, level, bar, next rank. */
export function LevelCard() {
  const t = useT()
  const me = useSession()
  const { xp, level, rank, current, needed } = useLevel()
  if (!me) return null

  const ratio = needed > 0 ? Math.min(1, current / needed) : 0
  // The next rank starts at the first level of the next floor up (RANK_FLOORS is highest first).
  const at = RANK_FLOORS.findIndex(([r]) => r === rank)
  const next = at > 0 ? RANK_FLOORS[at - 1] : null

  return (
    <div className={cx('level-card', `rank-${rank.toLowerCase()}`)}>
      <div className="level-card__head">
        <span className="level-badge__rank level-card__rank" aria-hidden="true">
          {rank}
        </span>
        <div className="level-card__text">
          <p className="level-card__title">{t.xp.ranks[rank]}</p>
          <p className="level-card__level">
            {t.xp.level(level)} · {t.xp.total(xp)}
          </p>
        </div>
      </div>
      <div
        className="level-card__bar"
        role="progressbar"
        aria-label={t.xp.title}
        aria-valuemin={0}
        aria-valuemax={needed}
        aria-valuenow={current}
      >
        <span style={{ transform: `scaleX(${ratio})` }} />
      </div>
      <p className="level-card__numbers">
        <span>{t.xp.progress(current, needed)}</span>
        <span>{next ? t.xp.nextRank(next[1] - level, t.xp.ranks[next[0]]) : t.xp.topRank}</span>
      </p>
    </div>
  )
}
