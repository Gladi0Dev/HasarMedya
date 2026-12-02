import { type ReactNode, Suspense, lazy, useLayoutEffect, useRef } from 'react'
import { cx } from '@arwes/react'

import { contentMode, useContentState } from '../content/store'
import type { ContentKey } from '../content/types'
import { usePendingApplications } from '../features/academy/hooks'
import { useSession, useSessionReady } from '../features/forum/hooks'
import { type Profile, isAdmin, isModerator } from '../features/forum/types'
import { useT } from '../i18n'
import { Link } from '../lib/router'
import { SignIn } from '../station/SignIn'
import { Heading, Lead } from '../ui/Heading'
import { Panel } from '../ui/Panel'
import { ApplicationsTab } from './ApplicationsTab'
import { EvaTab } from './EvaTab'
import { CopyRow } from './fields'
import { GamesTab } from './GamesTab'
import { LogTab, MembersTab, ReportsTab } from './ModerationTabs'
import { SetupTab } from './SetupTab'
import { VoicesTab, WorksTab } from './ShowcaseTabs'
import { CrewTab, ServicesTab, SiteTab, TriviaTab } from './TextTabs'

// The Academy editor (forms, quiz editor, lesson preview) is big and used rarely: its own chunk.
const AcademyTab = lazy(() => import('./AcademyTab').then((m) => ({ default: m.AcademyTab })))

const CONTENT_TABS = ['games', 'works', 'voices', 'trivia', 'crew', 'services', 'eva', 'site'] as const
const MOD_TABS = ['reports', 'log'] as const
type Tab = (typeof CONTENT_TABS)[number] | (typeof MOD_TABS)[number] | 'academy' | 'applications' | 'members' | 'setup'

/**
 * Which tabs this visitor gets.
 * - live (Supabase): decided by the account's role; the database enforces the same rules.
 * - local (npm run dev): everything; it's your own computer.
 * - static (built without Supabase): only Setup, since nothing can be saved.
 */
function tabsFor(me: Profile | null): Tab[] {
  if (contentMode === 'static') return ['setup']
  if (contentMode === 'local' || isAdmin(me)) return [...CONTENT_TABS, ...MOD_TABS, 'academy', 'applications', 'members', 'setup']
  if (isModerator(me)) return [...MOD_TABS]
  return []
}

export function AdminPage({ tab: requested }: { tab?: string }) {
  const t = useT()
  const me = useSession()
  const ready = useSessionReady()
  const state = useContentState()
  const tabs = tabsFor(me)
  // Applications waiting for a decision (admins only; in local mode everyone, like the rest of the panel).
  const pendingApplications = usePendingApplications(tabs.includes('applications'))
  const tab = tabs.includes(requested as Tab) ? (requested as Tab) : tabs[0]
  const listRef = useRef<HTMLUListElement>(null)

  // On narrow screens the tabs scroll sideways; keep the open one in view.
  useLayoutEffect(() => {
    const list = listRef.current
    const active = list?.querySelector<HTMLElement>('.is-active')
    if (!list || !active || list.scrollWidth <= list.clientWidth) return
    const l = list.getBoundingClientRect()
    const a = active.getBoundingClientRect()
    list.scrollLeft += a.left - l.left - (l.width - a.width) / 2
  }, [tab, tabs.length])

  const count = (key: Tab): number | null => {
    if (key === 'applications') return pendingApplications ? pendingApplications : null
    const list =
      key === 'eva' ? state.content?.faq : (CONTENT_TABS as readonly string[]).includes(key) ? state.content?.[key as ContentKey] : null
    return Array.isArray(list) ? list.length : null
  }

  let body: ReactNode
  if (contentMode === 'live' && !ready) {
    body = (
      <p className="loading" role="status">
        {t.content.loading}
      </p>
    )
  } else if (tabs.length === 0) {
    body = <Gate me={me} />
  } else {
    body = (
      <div className="admin__layout">
        <nav className="admin__tabs" aria-label={t.admin.sections}>
          <ul ref={listRef}>
            {tabs.map((key) => {
              const n = count(key)
              return (
                <li key={key}>
                  <Link
                    to={`/admin/${key}`}
                    className={cx('admin__tab', key === tab && 'is-active')}
                    aria-current={key === tab ? 'page' : undefined}
                  >
                    <span>{t.admin.tabs[key]}</span>
                    {n !== null && <span className="admin__count">{n}</span>}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <section className="admin__body" aria-label={t.admin.tabs[tab]}>
          {tab === 'games' && <GamesTab />}
          {tab === 'works' && <WorksTab />}
          {tab === 'voices' && <VoicesTab />}
          {tab === 'trivia' && <TriviaTab />}
          {tab === 'crew' && <CrewTab />}
          {tab === 'services' && <ServicesTab />}
          {tab === 'eva' && <EvaTab />}
          {tab === 'site' && <SiteTab />}
          {tab === 'reports' && <ReportsTab />}
          {tab === 'academy' && (
            <Suspense
              fallback={
                <p className="loading" role="status">
                  {t.content.loading}
                </p>
              }
            >
              <AcademyTab />
            </Suspense>
          )}
          {tab === 'applications' && <ApplicationsTab />}
          {tab === 'members' && <MembersTab />}
          {tab === 'log' && <LogTab />}
          {tab === 'setup' && <SetupTab />}
        </section>
      </div>
    )
  }

  return (
    <div className="container page admin">
      <Heading level={1}>{t.admin.title}</Heading>
      <Lead>{t.admin.lead}</Lead>

      <div className={cx('admin__strip', `admin__strip--${contentMode}`)}>
        <p className="admin__mode">
          <span className="admin__mode-dot" aria-hidden="true" />
          {t.admin.modes[contentMode]}
        </p>
        {contentMode === 'live' && me && tabs.length > 0 && (
          <p className="admin__who">{t.admin.signedInAs(me.displayName ?? me.username, t.forum.roles[me.role] || me.role)}</p>
        )}
      </div>
      {state.databaseOffline && (
        <p className="status-line status-line--error" role="alert">
          {t.admin.databaseOffline}
        </p>
      )}

      {body}
    </div>
  )
}

/** Shown on the live site to anyone without the admin or moderator role. */
function Gate({ me }: { me: Profile | null }) {
  const t = useT()
  const g = t.admin.gate
  return (
    <Panel frame="kranox" className="editor editor--solo gate">
      <h2 className="editor__title">{g.title}</h2>
      {!me ? (
        <>
          <p className="editor__body">{g.signIn}</p>
          <SignIn idPrefix="admin" />
        </>
      ) : (
        <>
          <p className="editor__body">{g.noRole(me.username)}</p>
          <p className="editor__body">{g.firstAdmin}</p>
          <CopyRow id="first-admin-sql" value={`update profiles set role = 'admin' where username = '${me.username}';`} />
        </>
      )}
    </Panel>
  )
}
