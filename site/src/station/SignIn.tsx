import { type FormEvent, useEffect, useState } from 'react'

import { AuthError } from '../features/backend/auth'
import { EMAIL_MAX, isValidEmail, normalizeEmail } from '../features/backend/authInput'
import { LIMITS, forumApi } from '../features/forum/api'
import { errorText, useSessionReady } from '../features/forum/hooks'
import { useT } from '../i18n'
import type { Messages } from '../i18n/en'
import { showToast } from '../lib/toast'
import { Button } from '../ui/Button'
import '../styles/signin.css'

/**
 * How people get in. On the live forum: Discord, Google or an e-mail link (no
 * password anywhere). In the demo: a callsign that stays in this browser.
 */
export function SignIn({ idPrefix }: { idPrefix: string }) {
  return forumApi.signIn === 'discord' ? <LiveSignIn idPrefix={idPrefix} /> : <CallsignSignIn idPrefix={idPrefix} />
}

type Method = 'discord' | 'google'
const RESEND_SECONDS = 60

function LiveSignIn({ idPrefix }: { idPrefix: string }) {
  const t = useT()
  const ready = useSessionReady()
  const [busy, setBusy] = useState<'discord' | 'google' | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!ready) {
    return (
      <p className="loading" role="status">
        {t.crew.checking}
      </p>
    )
  }

  const route = () => window.location.hash.replace(/^#/, '') || '/'

  const start = async (method: 'discord' | 'google') => {
    setBusy(method)
    setError(null)
    try {
      if (method === 'discord') await forumApi.signInWithDiscord(route())
      else await forumApi.signInWithGoogle(route())
      // The browser is on its way to the provider now.
    } catch (err) {
      setError(authErrorText(t, err))
      setBusy(null)
    }
  }

  const label = (method: Method, name: string) => (busy === method ? t.auth.opening(name) : t.auth[method])

  return (
    <div className="signin">
      <div className="signin__methods">
        <Button tone="signal" onClick={() => void start('discord')} disabled={busy !== null}>
          <DiscordGlyph />
          {label('discord', 'Discord')}
        </Button>
        <Button tone="phosphor" onClick={() => void start('google')} disabled={busy !== null}>
          <GoogleGlyph />
          {label('google', 'Google')}
        </Button>
      </div>
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
      <EmailSignIn idPrefix={idPrefix} route={route} />
      <p className="signin__note">
        {t.auth.note} <a href="#/privacy">{t.auth.privacy}</a>
      </p>
    </div>
  )
}

function EmailSignIn({ idPrefix, route }: { idPrefix: string; route: () => string }) {
  const t = useT()
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [wait, setWait] = useState(0)
  const inputId = `${idPrefix}-email`
  const errorId = `${idPrefix}-email-error`

  // Counts the resend delay down once a second.
  useEffect(() => {
    if (wait <= 0) return
    const id = window.setTimeout(() => setWait((w) => w - 1), 1000)
    return () => window.clearTimeout(id)
  }, [wait])

  const send = async () => {
    if (sending || wait > 0) return
    if (!isValidEmail(email)) {
      setError(t.auth.errors['invalid-email'])
      return
    }
    setSending(true)
    setError(null)
    try {
      await forumApi.signInWithEmail(email, route())
      setSentTo(normalizeEmail(email))
      setWait(RESEND_SECONDS)
    } catch (err) {
      setError(authErrorText(t, err))
    } finally {
      setSending(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void send()
  }

  if (sentTo) {
    return (
      <div className="signin__sent" role="status">
        <p className="field__label">{t.auth.sentTitle}</p>
        <p>{t.auth.sentBody(sentTo)}</p>
        <div className="signin__row">
          <Button size="small" onClick={() => void send()} disabled={sending || wait > 0}>
            {wait > 0 ? t.auth.resendIn(wait) : t.auth.resend}
          </Button>
          <Button
            size="small"
            tone="amber"
            onClick={() => {
              setSentTo(null)
              setError(null)
            }}
          >
            {t.auth.otherEmail}
          </Button>
        </div>
        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="signin__form" noValidate>
      <label htmlFor={inputId} className="field__label">
        {t.auth.emailLabel}
      </label>
      <div className="signin__row">
        <input
          id={inputId}
          className="input"
          type="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t.auth.emailPlaceholder}
          autoComplete="email"
          maxLength={EMAIL_MAX}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        <Button size="small" type="submit" disabled={sending}>
          {sending ? t.auth.sending : t.auth.sendLink}
        </Button>
      </div>
      {error && (
        <p className="field__error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

function authErrorText(t: Messages, err: unknown): string {
  if (err instanceof AuthError) return t.auth.errors[err.code]
  return errorText(t, err)
}

function CallsignSignIn({ idPrefix }: { idPrefix: string }) {
  const t = useT()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const inputId = `${idPrefix}-callsign`
  const errorId = `${idPrefix}-callsign-error`

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    try {
      const me = await forumApi.signInWithCallsign(name)
      setName('')
      setError(null)
      showToast(t.crew.signedIn(me.username))
    } catch (err) {
      setError(errorText(t, err))
    }
  }

  return (
    <div className="signin">
      {import.meta.env.DEV && <p className="signin__setup">{t.crew.discordSetup}</p>}
      <form onSubmit={submit} className="signin__form" noValidate>
        <label htmlFor={inputId} className="field__label">
          {t.crew.callsignLabel}
        </label>
        <div className="signin__row">
          <input
            id={inputId}
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.crew.callsignPlaceholder}
            autoComplete="nickname"
            minLength={LIMITS.nameMin}
            maxLength={LIMITS.nameMax}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
          />
          <Button size="small" type="submit">
            {t.crew.callsignSubmit}
          </Button>
        </div>
        {error && (
          <p className="field__error" id={errorId} role="alert">
            {error}
          </p>
        )}
      </form>
    </div>
  )
}

/** A generic chat-bubble mark (not Discord's logo). */
function DiscordGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className="btn__icon">
      <path d="M5 5h14v10h-7l-4 4v-4H5z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="9.5" cy="10" r="1.1" fill="currentColor" />
      <circle cx="14.5" cy="10" r="1.1" fill="currentColor" />
    </svg>
  )
}

/** A generic "G" mark (not Google's logo). */
function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className="btn__icon">
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 12h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}
