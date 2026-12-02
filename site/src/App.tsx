import { type ReactNode, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Animator, AnimatorGeneralProvider, BleepsProvider } from '@arwes/react'

import { soundSettings } from './config/sounds'
import { loadContent, useContentState } from './content/store'
import type { AuthRedirect } from './features/backend/auth'
import { onOpenCrewPanel, onSignInComplete } from './features/backend/events'
import { I18nProvider, useT } from './i18n'
import { PreferencesProvider, usePreferences } from './lib/preferences'
import { matchPath, navigate, usePath } from './lib/router'
import { session } from './lib/storage'
import { showToast } from './lib/toast'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'
import { Trivia } from './pages/Trivia'
import { Wizard } from './pages/Wizard'
import { WorksWindow } from './pages/WorksWindow'
import { ForumCategory } from './pages/forum/ForumCategory'
import { ForumHome } from './pages/forum/ForumHome'
import { ForumNew } from './pages/forum/ForumNew'
import { ForumThread } from './pages/forum/ForumThread'
import { BootSequence } from './station/BootSequence'
import { CrewPanel } from './station/CrewPanel'
import { Eva } from './station/Eva'
import { Footer } from './station/Footer'
import { Rails } from './station/Rails'
import { RouteStage } from './station/RouteStage'
import { StationBackground } from './station/StationBackground'
import { StatusBar } from './station/StatusBar'
import { Toasts } from './station/Toasts'
import { Button } from './ui/Button'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { Heading, Lead } from './ui/Heading'

// The Academy loads as its own chunk, only when someone opens it.
// The admin panel is its own chunk: few visitors open it, and it pulls in the Academy data layer.
const AdminPage = lazy(() => import('./admin/AdminPage').then((m) => ({ default: m.AdminPage })))
const AcademyHome = lazy(() => import('./pages/academy/AcademyHome').then((m) => ({ default: m.AcademyHome })))
const AcademyCourse = lazy(() => import('./pages/academy/AcademyCourse').then((m) => ({ default: m.AcademyCourse })))
const AcademyLesson = lazy(() => import('./pages/academy/AcademyLesson').then((m) => ({ default: m.AcademyLesson })))
const AcademyCheck = lazy(() => import('./pages/academy/AcademyCheck').then((m) => ({ default: m.AcademyCheck })))
const Profile = lazy(() => import('./pages/Profile').then((m) => ({ default: m.Profile })))
const Privacy = lazy(() => import('./pages/Privacy').then((m) => ({ default: m.Privacy })))
const AcademyApply = lazy(() => import('./pages/academy/AcademyApply').then((m) => ({ default: m.AcademyApply })))

function AcademyLoading() {
  const t = useT()
  return (
    <div className="container page">
      <p className="loading" role="status">
        {t.content.loading}
      </p>
    </div>
  )
}

function route(path: string): ReactNode {
  let m: Record<string, string> | null
  if (path === '/' || path === '' || path === '/works') return <Home />
  if (matchPath('/wizard', path)) return <Wizard />
  if (matchPath('/trivia', path)) return <Trivia />
  if (matchPath('/forum', path)) return <ForumHome />
  if ((m = matchPath('/forum/c/:slug', path))) return <ForumCategory slug={m.slug} />
  if ((m = matchPath('/forum/thread/:id', path))) return <ForumThread id={m.id} />
  if (matchPath('/forum/new', path)) return <ForumNew />
  if ((m = matchPath('/forum/new/:slug', path))) return <ForumNew slug={m.slug} />
  if (matchPath('/academy', path))
    return (
      <Suspense fallback={<AcademyLoading />}>
        <AcademyHome />
      </Suspense>
    )
  if (matchPath('/academy/check', path))
    return (
      <Suspense fallback={<AcademyLoading />}>
        <AcademyCheck />
      </Suspense>
    )
  if (matchPath('/academy/apply', path))
    return (
      <Suspense fallback={<AcademyLoading />}>
        <AcademyApply />
      </Suspense>
    )
  if ((m = matchPath('/academy/course/:slug', path)))
    return (
      <Suspense fallback={<AcademyLoading />}>
        <AcademyCourse slug={m.slug} />
      </Suspense>
    )
  if ((m = matchPath('/academy/lesson/:id', path)))
    return (
      <Suspense fallback={<AcademyLoading />}>
        <AcademyLesson key={m.id} id={m.id} />
      </Suspense>
    )
  if (matchPath('/profile', path))
    return (
      <Suspense fallback={<AcademyLoading />}>
        <Profile />
      </Suspense>
    )
  if (matchPath('/privacy', path))
    return (
      <Suspense fallback={<AcademyLoading />}>
        <Privacy />
      </Suspense>
    )
  if (matchPath('/admin', path)) {
    return (
      <Suspense fallback={<AcademyLoading />}>
        <AdminPage />
      </Suspense>
    )
  }
  if ((m = matchPath('/admin/:tab', path))) {
    return (
      <Suspense fallback={<AcademyLoading />}>
        <AdminPage tab={m.tab} />
      </Suspense>
    )
  }
  return <NotFound />
}

function sectorKey(path: string): string {
  if (path === '/') return 'home'
  const first = path.split('/')[1]
  return ['wizard', 'forum', 'trivia', 'academy', 'admin', 'works', 'profile', 'privacy'].includes(first) ? first : 'lost'
}

// Academy pages keep the default (one stage per path): moving between lessons replays the page
// transition and scrolls back to the top, which is what a new lesson should feel like.
// Admin tabs share one stage so switching tabs doesn't replay the page transition;
// #/works is the home page with the "Our work" window open over it.
const stageKey = (path: string) => (path.startsWith('/admin') ? '/admin' : path === '/works' ? '/' : path)

/** Holds the pages until the content files have loaded. */
function ContentGate({ path }: { path: string }) {
  const t = useT()
  const content = useContentState()
  if (content.status === 'ready') return <>{route(path)}</>
  if (content.status === 'error') {
    return (
      <div className="container page page--narrow">
        <Heading level={1}>{t.notFound.title}</Heading>
        <Lead>{t.content.error}</Lead>
        <Button tone="signal" onClick={() => void loadContent()}>
          {t.content.retry}
        </Button>
      </div>
    )
  }
  return (
    <div className="container page">
      <p className="loading" role="status">
        {t.content.loading}
      </p>
    </div>
  )
}

function Station({ redirect }: { redirect: AuthRedirect }) {
  const t = useT()
  const path = usePath()
  const { sound, volume, motion } = usePreferences()
  const [booting, setBooting] = useState(() => motion && !session.get('booted', false))
  const [crewOpen, setCrewOpen] = useState(false)
  const crewButtonRef = useRef<HTMLButtonElement>(null)

  const bleepsCommon = useMemo(() => ({ disabled: !sound }), [sound])
  const bleeps = useMemo(() => soundSettings(volume), [volume])

  const endBoot = useCallback(() => {
    session.set('booted', true)
    setBooting(false)
  }, [])

  const closeWorks = useCallback(() => navigate('/'), [])

  const closeCrew = useCallback(() => {
    setCrewOpen(false)
    crewButtonRef.current?.focus()
  }, [])

  useEffect(() => {
    void loadContent()
  }, [])

  // Tab title follows the route: "Academy · HasarMedya".
  useEffect(() => {
    const first = sectorKey(path)
    const names: Record<string, string> = {
      wizard: t.nav.wizard,
      forum: t.nav.forum,
      trivia: t.nav.trivia,
      academy: t.nav.academy,
      admin: t.station.sectors.admin,
      lost: t.notFound.title
    }
    const name = names[first]
    document.title = name ? `${name} · HasarMedya` : 'HasarMedya'
  }, [path, t])

  // With animations off, CSS ambient effects and transitions stop too.
  useEffect(() => {
    document.documentElement.classList.toggle('still', !motion)
  }, [motion])

  // Back from Discord: say hello and return to the page the sign-in started on.
  useEffect(() => {
    if (redirect.status === 'error') showToast(t.crew.signInErrors[redirect.reason], 'error')
    return onSignInComplete((me, route) => {
      if (route !== path) navigate(route)
      showToast(t.crew.signedIn(me.displayName ?? me.username))
    })
    // Registered once; the redirect is read at startup.
  }, [])

  useEffect(() => onOpenCrewPanel(() => setCrewOpen(true)), [])

  return (
    <AnimatorGeneralProvider duration={{ enter: 0.45, exit: 0.22, stagger: 0.06 }} disabled={!motion}>
      <BleepsProvider {...bleeps} common={bleepsCommon}>
        {/* Toggling animations rebuilds the animated tree so every node picks up the change. */}
        <Animator root key={motion ? 'motion' : 'still'} active={!booting} combine>
          <StationBackground />
          <div className="app">
            <a
              className="skip-link"
              href="#content"
              onClick={(e) => {
                e.preventDefault()
                document.getElementById('content')?.focus()
              }}
            >
              {t.nav.skip}
            </a>
            <StatusBar path={path} onOpenCrew={() => setCrewOpen(true)} crewButtonRef={crewButtonRef} />
            <Rails sector={t.station.sectors[sectorKey(path)]} />
            <main id="content" tabIndex={-1}>
              <ErrorBoundary resetKey={path}>
                <RouteStage path={path} stageKey={stageKey} render={(p) => <ContentGate path={p} />} />
              </ErrorBoundary>
            </main>
            <Footer />
          </div>
        </Animator>
        <CrewPanel open={crewOpen} onClose={closeCrew} />
        <WorksWindow open={path === '/works'} onClose={closeWorks} />
        {!booting && <Eva />}
        <Toasts />
        {booting && <BootSequence onDone={endBoot} />}
      </BleepsProvider>
    </AnimatorGeneralProvider>
  )
}

export function App({ redirect }: { redirect: AuthRedirect }) {
  return (
    <I18nProvider>
      <PreferencesProvider>
        <Station redirect={redirect} />
      </PreferencesProvider>
    </I18nProvider>
  )
}
