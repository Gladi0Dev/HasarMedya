import { useEffect, useRef, useState } from 'react'
import { Animator, cx, useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { forumApi } from '../features/forum/api'
import { errorText, useSession } from '../features/forum/hooks'
import { type Locale, useI18n, useT } from '../i18n'
import { usePreferences } from '../lib/preferences'
import { Link } from '../lib/router'
import { local } from '../lib/storage'
import { showToast } from '../lib/toast'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Frame } from '../ui/Frame'
import { Switch } from '../ui/Switch'
import { bannerStyle } from '../config/banners'
import { canSetBanner } from '../features/forum/types'
import { BannerPicker } from './BannerPicker'
import { awardXp, useXp } from '../features/xp/hooks'
import { session } from '../lib/storage'
import { LevelCard } from './LevelBadge'
import { RenameUsername } from './RenameUsername'
import { SignIn } from './SignIn'

interface CrewPanelProps {
  open: boolean
  onClose: () => void
}

/**
 * The crew member's own console: identity, record, comms and settings.
 * Slides in from the right; its frame draws in as it opens.
 */
export function CrewPanel({ open, onClose }: CrewPanelProps) {
  const t = useT()
  const { locale, available, setLocale } = useI18n()
  const me = useSession()
  const prefs = usePreferences()
  const bleeps = useBleeps<SoundName>()
  const panelRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const [stats, setStats] = useState<{ threads: number; replies: number } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const { recent } = useXp()
  const triviaBest = open ? local.get('trivia-best', 0) : 0

  useEffect(() => {
    const panel = panelRef.current
    if (panel) panel.inert = !open
    if (!open) return

    bleeps.open?.play()
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // bleeps is stable for the life of the provider.
  }, [open, onClose])

  // A background picture completes the profile: ask for the one-time award. The flag keeps this
  // to one request per tab and member; the server (or the demo) pays once whatever happens.
  useEffect(() => {
    if (!me?.banner) return
    if (session.get<string | null>('xp-profile', null) === me.id) return
    session.set('xp-profile', me.id)
    void awardXp(t, 'profile', 'first')
  }, [me?.id, me?.banner])

  useEffect(() => {
    if (open && me) forumApi.stats(me.id).then(setStats, () => setStats(null))
    else setStats(null)
    if (!open) setConfirmDelete(false)
  }, [open, me])

  const deleteAccount = async () => {
    setDeleting(true)
    try {
      await forumApi.deleteAccount()
      showToast(t.crew.deleted)
    } catch (err) {
      showToast(errorText(t, err), 'error')
    }
    setDeleting(false)
    setConfirmDelete(false)
  }

  const close = () => {
    bleeps.close?.play()
    onClose()
  }

  return (
    <>
      <div className={cx('scrim', open && 'is-open')} onClick={close} aria-hidden="true" />
      <aside
        ref={panelRef}
        className={cx('crew-panel', open && 'is-open')}
        role="dialog"
        aria-modal="true"
        aria-labelledby="crew-panel-title"
      >
        <Animator root active={open} combine manager="stagger" duration={{ enter: 0.35, exit: 0.2, stagger: 0.05 }}>
          <Animator>
            <Frame kind="kranox" className="crew-panel__frame" />
          </Animator>
          <div className="crew-panel__inner">
            <header className="crew-panel__head">
              <h2 id="crew-panel-title" className="crew-panel__title">
                {t.crew.title}
              </h2>
              <button ref={closeRef} type="button" className="icon-btn" onClick={close} title={t.crew.close}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
                <span className="sr-only">{t.crew.close}</span>
              </button>
            </header>

            <section className="crew-section">
              <h3 className="crew-section__title">{t.crew.identity}</h3>
              {me ? (
                <>
                <div className={cx('identity', me.banner && 'has-banner identity--banner')} style={bannerStyle(me.banner)}>
                  <Avatar name={me.displayName ?? me.username} url={me.avatarUrl} size="lg" />
                  <div className="identity__text">
                    <p className="identity__name">{me.displayName ?? me.username}</p>
                    <p className="identity__meta">
                      <span>@{me.username}</span>
                      <span className="tag">{t.crew.via[me.provider ?? forumApi.signIn]}</span>
                      {t.forum.roles[me.role] && <span className={`tag tag--${me.role}`}>{t.forum.roles[me.role]}</span>}
                    </p>
                  </div>
                  <Button
                    size="small"
                    onClick={() => {
                      void forumApi.signOut()
                      showToast(t.crew.signedOut)
                    }}
                  >
                    {t.crew.signOut}
                  </Button>
                </div>
                <RenameUsername current={me.username} />
                </>
              ) : (
                <>
                  <p className="crew-section__lead">{t.crew.signedOutTitle}</p>
                  <p className="crew-section__note">{t.crew.signedOutBody[forumApi.signIn]}</p>
                  <SignIn idPrefix="crew" />
                </>
              )}
              {canSetBanner(me) && me && <BannerPicker me={me} />}
            </section>

            {me && (
              <section className="crew-section">
                <h3 className="crew-section__title">{t.xp.title}</h3>
                <LevelCard />
                <p className="crew-section__note crew-profile-link">
                  <Link to="/profile" onClick={onClose}>
                    {t.profile.open}
                  </Link>
                </p>
                <h4 className="level-recent__title">{t.xp.recent}</h4>
                {recent.length === 0 ? (
                  <p className="crew-section__note">{t.xp.noRecent}</p>
                ) : (
                  <ul className="level-recent">
                    {recent.slice(0, 6).map((e) => (
                      <li key={`${e.kind}:${e.ref}:${e.at}`}>
                        <span>{t.xp.kinds[e.kind]}</span>
                        <span className="level-recent__amount">+{e.amount} XP</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            <section className="crew-section">
              <h3 className="crew-section__title">{t.crew.record}</h3>
              <dl className="readouts">
                <div className="readout">
                  <dt>{t.crew.triviaBest}</dt>
                  <dd>{triviaBest}</dd>
                </div>
                {me && (
                  <>
                    <div className="readout">
                      <dt>{t.crew.threads}</dt>
                      <dd>{stats?.threads ?? 0}</dd>
                    </div>
                    <div className="readout">
                      <dt>{t.crew.replies}</dt>
                      <dd>{stats?.replies ?? 0}</dd>
                    </div>
                  </>
                )}
              </dl>
            </section>


            <section className="crew-section">
              <h3 className="crew-section__title">{t.crew.settings}</h3>
              <Switch id="setting-sound" label={t.controls.sounds} checked={prefs.sound} onChange={prefs.setSound} />
              <div className="setting">
                <label className="setting__label" htmlFor="setting-volume">
                  {t.controls.volume}
                </label>
                <input
                  id="setting-volume"
                  type="range"
                  className="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={prefs.volume}
                  disabled={!prefs.sound}
                  onChange={(e) => prefs.setVolume(Number(e.target.value))}
                  onPointerUp={() => bleeps.click?.play()}
                />
              </div>
              <Switch id="setting-motion" label={t.controls.motion} checked={prefs.motion} onChange={prefs.setMotion} />
              <div className="setting">
                <label className="setting__label" htmlFor="setting-language">
                  {t.lang.label}
                </label>
                <select
                  id="setting-language"
                  className="input setting__select"
                  value={locale}
                  onChange={(e) => setLocale(e.target.value as Locale)}
                >
                  {available.map((l) => (
                    <option key={l} value={l}>
                      {t.lang.names[l]}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {me && (
              <section className="crew-section">
                <h3 className="crew-section__title">{t.crew.account}</h3>
                <p className="crew-section__note">{t.crew.dataNote[forumApi.signIn]}</p>
                {confirmDelete ? (
                  <div className="inline-confirm inline-confirm--stack" role="group" aria-label={t.crew.deleteAccount}>
                    <span>{t.crew.deleteConfirm}</span>
                    <span className="inline-confirm__actions">
                      <button
                        type="button"
                        className="text-button text-button--danger"
                        disabled={deleting}
                        onClick={() => void deleteAccount()}
                      >
                        {t.crew.deleteYes}
                      </button>
                      <button type="button" className="text-button" onClick={() => setConfirmDelete(false)}>
                        {t.forum.cancel}
                      </button>
                    </span>
                  </div>
                ) : (
                  <button type="button" className="text-button text-button--danger" onClick={() => setConfirmDelete(true)}>
                    {t.crew.deleteAccount}
                  </button>
                )}
              </section>
            )}

            <p className="crew-panel__admin">
              <Link to="/admin" onClick={onClose}>
                {t.footer.admin}
              </Link>
            </p>
          </div>
        </Animator>
      </aside>
    </>
  )
}
