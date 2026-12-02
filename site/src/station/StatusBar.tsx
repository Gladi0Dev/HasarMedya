import { type RefObject, useLayoutEffect, useRef, useState } from 'react'
import { cx, useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { useI18n, useT } from '../i18n'
import { usePreferences } from '../lib/preferences'
import { Link } from '../lib/router'
import { Avatar } from '../ui/Avatar'
import { useSession } from '../features/forum/hooks'
import { useDailyVisit } from '../features/xp/hooks'
import { Clock } from './Clock'
import { LevelBadge } from './LevelBadge'

interface StatusBarProps {
  path: string
  onOpenCrew: () => void
  crewButtonRef: RefObject<HTMLButtonElement>
}

export function StatusBar({ path, onOpenCrew, crewButtonRef }: StatusBarProps) {
  const t = useT()
  const { locale, available, setLocale } = useI18n()
  const { sound, motion, setSound, setMotion } = usePreferences()
  const bleeps = useBleeps<SoundName>()
  const me = useSession()
  // The first visit of the day while signed in earns the daily award.
  useDailyVisit()

  const nav = [
    { to: '/', label: t.nav.home, active: path === '/' || path === '/works' },
    { to: '/wizard', label: t.nav.wizard, active: path.startsWith('/wizard') },
    { to: '/forum', label: t.nav.forum, active: path.startsWith('/forum') },
    { to: '/academy', label: t.nav.academy, active: path.startsWith('/academy') },
    { to: '/trivia', label: t.nav.trivia, active: path.startsWith('/trivia') }
  ]

  // The indicator under the active link glides to its new position.
  const listRef = useRef<HTMLUListElement>(null)
  const [bar, setBar] = useState<{ x: number; w: number } | null>(null)
  const activeIndex = nav.findIndex((n) => n.active)

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const measure = () => {
      const link = list.querySelectorAll<HTMLElement>('.nav__link')[activeIndex]
      setBar(link ? { x: link.offsetLeft, w: link.offsetWidth } : null)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    return () => observer.disconnect()
  }, [activeIndex, t])

  return (
    <header className="statusbar">
      <div className="statusbar__inner">
        <Link to="/" className="wordmark" aria-label={t.nav.homeAria}>
          <span className="wordmark__lamp" aria-hidden="true" />
          HasarMedya
        </Link>

        <nav className="nav" aria-label={t.nav.label}>
          <ul ref={listRef}>
            {nav.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className={cx('nav__link', item.active && 'is-active')}
                  aria-current={item.active ? 'page' : undefined}
                  onMouseEnter={() => bleeps.hover?.play()}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          {bar && (
            <span
              className="nav__bar"
              aria-hidden="true"
              style={{ transform: `translateX(${bar.x}px)`, width: bar.w }}
            />
          )}
        </nav>

        <div className="telemetry">
          <Clock />
        </div>

        <div className="controls">
          <div className="lang" role="group" aria-label={t.lang.label}>
            {available.map((l) => (
              <button
                key={l}
                type="button"
                lang={l}
                className={cx('lang__btn', l === locale && 'is-on')}
                aria-pressed={l === locale}
                title={t.lang.names[l]}
                onClick={() => {
                  setLocale(l)
                  bleeps.click?.play()
                }}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-pressed={sound}
            title={sound ? t.controls.soundOn : t.controls.soundOff}
            onClick={() => setSound(!sound)}
          >
            <SpeakerIcon on={sound} />
            <span className="sr-only">{t.controls.sounds}</span>
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--motion"
            aria-pressed={motion}
            title={motion ? t.controls.motionOn : t.controls.motionOff}
            onClick={() => setMotion(!motion)}
          >
            <MotionIcon on={motion} />
            <span className="sr-only">{t.controls.motion}</span>
          </button>
          <LevelBadge />
          <button
            ref={crewButtonRef}
            data-crew-open
            type="button"
            className={cx('crew-btn', me && 'is-signed-in')}
            aria-haspopup="dialog"
            title={t.controls.openCrew}
            onClick={onOpenCrew}
          >
            {me ? (
              <>
                <Avatar name={me.displayName ?? me.username} url={me.avatarUrl} size="sm" />
                <span className="crew-btn__name">{me.displayName ?? me.username}</span>
              </>
            ) : (
              <>
                <BadgeIcon />
                <span className="crew-btn__name">{t.controls.signIn}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  )
}

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M4 9h4l5-4v14l-5-4H4z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      {on ? (
        <path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      ) : (
        <path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      )}
    </svg>
  )
}

function MotionIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d="M3 12h3l2.5-6 4 12 3-9 2 3H21"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity={on ? 1 : 0.35}
      />
      {!on && <path d="M4 20L20 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
    </svg>
  )
}

function BadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <rect x="4" y="5" width="16" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="9.5" cy="11" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M6.5 16c.6-1.6 1.7-2.4 3-2.4s2.4.8 3 2.4M14.5 10h3M14.5 13h3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}
