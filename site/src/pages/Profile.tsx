import { cx } from '@arwes/react'

import { bannerStyle } from '../config/banners'
import { openCrewPanel } from '../features/backend/events'
import { MyLists } from '../features/library/MyLists'
import { Recommendations } from '../features/recommend/Recommendations'
import { forumApi } from '../features/forum/api'
import { useSession, useSessionReady } from '../features/forum/hooks'
import { xpApi } from '../features/xp/api'
import { useXp } from '../features/xp/hooks'
import { mergeEvents, questStatus, todayKey } from '../features/xp/quests'
import { STREAK_LENGTH, daysToStreakAward, lastDays, streakFromDays } from '../features/xp/streak'
import { FORUM_DAILY_CAP, XP_VALUES, type XpKind } from '../features/xp/types'
import { useI18n, useT } from '../i18n'
import { Link } from '../lib/router'
import { LevelCard } from '../station/LevelBadge'
import { SignIn } from '../station/SignIn'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Heading, Lead } from '../ui/Heading'
import { Panel } from '../ui/Panel'
import '../styles/profile.css'

/** Order of the "how to earn XP" list: what a visit gives first, the Academy and forum last. */
const HOW_ORDER: XpKind[] = [
  'daily',
  'streak',
  'trivia',
  'wizard',
  'check',
  'profile',
  'lesson',
  'quiz',
  'course',
  'thread',
  'reply'
]

/** The member's own page: level, today's goals, streak, how XP is earned. */
export function Profile() {
  const t = useT()
  const me = useSession()
  const ready = useSessionReady()

  if (!me) {
    return (
      <div className="container page page--narrow profile">
        <Heading level={1}>{t.profile.title}</Heading>
        <Lead>{t.profile.lead}</Lead>
        {ready ? (
          <Panel frame="corners" className="profile-card">
            <h2 className="profile-card__title">{t.profile.signedOutTitle}</h2>
            <p className="crew-section__note">{t.profile.signedOutBody}</p>
            <SignIn idPrefix="profile" />
          </Panel>
        ) : (
          <p className="loading" role="status">
            {t.crew.checking}
          </p>
        )}
      </div>
    )
  }
  return <SignedIn />
}

function SignedIn() {
  const t = useT()
  const { locale } = useI18n()
  const me = useSession()
  const xp = useXp()

  if (!me) return null

  // The live server counts days in UTC, the demo in the visitor's own time zone.
  const utc = xpApi.mode === 'live'
  const today = todayKey(utc)
  const events = mergeEvents(xp.today, xp.recent)
  const quests = questStatus(events, today, utc)
  const doneCount = quests.filter((q) => q.done).length
  const days = xp.days ?? events.filter((e) => e.kind === 'daily').map((e) => e.ref)
  const streak = streakFromDays(days, today)
  const week = lastDays(today, STREAK_LENGTH)
  const dayWithVisit = new Set(days)

  const openSettings = () => openCrewPanel()
  const when = (iso: string) => {
    const d = new Date(iso)
    return Number.isNaN(d.getTime())
      ? ''
      : d.toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div className="container page profile">
      <Heading level={1}>{t.profile.title}</Heading>

      <Panel
        frame="kranox"
        className={cx('profile-head', me.banner && 'has-banner')}
        style={bannerStyle(me.banner)}
      >
        <div className="profile-head__who">
          <Avatar name={me.displayName ?? me.username} url={me.avatarUrl} size="lg" />
          <div className="profile-head__text">
            <p className="profile-head__name">{me.displayName ?? me.username}</p>
            <p className="identity__meta">
              <span>@{me.username}</span>
              <span className="tag">{t.crew.via[me.provider ?? forumApi.signIn]}</span>
              {t.forum.roles[me.role] && <span className={`tag tag--${me.role}`}>{t.forum.roles[me.role]}</span>}
            </p>
          </div>
        </div>
        <LevelCard />
        <p className="profile-head__actions">
          <Button size="small" onClick={openSettings}>
            {t.profile.settings}
          </Button>
          <span className="crew-section__note">{t.profile.settingsNote}</span>
        </p>
      </Panel>

      <div className="profile-grid">
        <div className="profile-main">
          <Panel frame="corners" className="profile-card">
            <h2 className="profile-card__title">{t.quests.title}</h2>
            <p className="profile-count">
              <span>{t.quests.progress(doneCount, quests.length)}</span>
              <span>{doneCount === quests.length ? t.quests.allDone : ''}</span>
            </p>
            <div
              className="quest-bar"
              role="progressbar"
              aria-label={t.quests.title}
              aria-valuemin={0}
              aria-valuemax={quests.length}
              aria-valuenow={doneCount}
            >
              <span style={{ transform: `scaleX(${doneCount / quests.length})` }} />
            </div>
            <ul className="quest-list">
              {quests.map((q) => {
                const text = t.quests.items[q.id]
                return (
                  <li key={q.id} className={cx('quest', q.done && 'is-done')}>
                    <span className="quest__mark" aria-hidden="true">
                      {q.done ? '✓' : ''}
                    </span>
                    <span className="quest__text">
                      <span className="quest__title">
                        {q.to && !q.done ? <Link to={q.to}>{text.title}</Link> : text.title}
                      </span>
                      <span className="quest__hint">{text.hint}</span>
                    </span>
                    <span className="quest__side">
                      <span className="quest__xp">+{q.xp} XP</span>
                      <span className="quest__state">{q.done ? t.quests.done : t.quests.todo}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </Panel>

          <Panel frame="corners" className="profile-card">
            <h2 className="profile-card__title">{t.quests.streakTitle}</h2>
            <p className="streak__count">
              <span className="streak__number">{streak.count}</span>
              <span>{t.quests.streakDays(streak.count)}</span>
            </p>
            <ol className="streak__week" aria-label={t.quests.weekLabel}>
              {week.map((d) => (
                <li key={d} className={cx('streak__day', dayWithVisit.has(d) && 'is-on', d === today && 'is-today')}>
                  <span className="sr-only">
                    {d}: {dayWithVisit.has(d) ? t.quests.done : t.quests.todo}
                  </span>
                  <span aria-hidden="true">{dayWithVisit.has(d) ? '✓' : ''}</span>
                </li>
              ))}
            </ol>
            <p className="crew-section__note">
              {streak.count === 0
                ? t.quests.streakNone(XP_VALUES.streak)
                : t.quests.streakNext(daysToStreakAward(streak.count), XP_VALUES.streak)}
            </p>
          </Panel>
        </div>

        <div className="profile-side">
          <Recommendations />
          <MyLists />

          <Panel frame="corners" className="profile-card">
            <h2 className="profile-card__title">{t.profile.recentTitle}</h2>
            {xp.recent.length === 0 ? (
              <p className="empty">{t.xp.noRecent}</p>
            ) : (
              <ul className="level-recent profile-recent">
                {xp.recent.slice(0, 10).map((e) => (
                  <li key={`${e.kind}:${e.ref}:${e.at}`}>
                    <span className="profile-recent__what">
                      <span>{t.xp.kinds[e.kind]}</span>
                      <time className="profile-recent__when" dateTime={e.at}>
                        {when(e.at)}
                      </time>
                    </span>
                    <span className="level-recent__amount">+{e.amount} XP</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <Panel frame="corners" className="profile-card profile-how">
        <h2 className="profile-card__title">{t.profile.howTitle}</h2>
        <ul className="how-list">
          {HOW_ORDER.map((kind) => (
            <li key={kind}>
              <span className="how-list__text">
                <span className="how-list__title">{t.xp.kinds[kind]}</span>
                <span className="how-list__hint">{t.profile.how[kind]}</span>
              </span>
              <span className="level-recent__amount">+{XP_VALUES[kind]} XP</span>
            </li>
          ))}
        </ul>
        <p className="crew-section__note">{t.profile.forumCap(FORUM_DAILY_CAP)}</p>
        <p className="crew-section__note">{t.profile.ownCourse}</p>
      </Panel>
    </div>
  )
}
