import { local, session } from '../../lib/storage'
import { AuthError, EMAIL_MAX, classifyAuthError, isValidEmail, normalizeEmail } from './authInput'
import { siteUrl } from './config'
import { supabase } from './supabase'

// Sign in through Supabase Auth: Discord, Google (OAuth) or an e-mail link.
// There is no password anywhere: the site never stores one.
//
// OAuth (Discord, Google)
// 1. startOAuthSignIn() remembers the current page and sends the visitor to
//    the provider via Supabase. Supabase holds the client secret.
// 2. The provider asks for consent and returns to Supabase, which creates the
//    account (and, through a database trigger, the forum profile).
// 3. Supabase sends the visitor back here with `?code=...`; supabase-js swaps
//    it for a session and removes it from the address bar.
// 4. The forum layer loads the profile and takes the visitor back to the page
//    they started from (takeReturnRoute()).
//
// E-mail link
// startEmailSignIn() asks Supabase to mail a one-time link. Opening it returns
// here the same way as step 3 (PKCE, so `?code=`), or with `#error=...` when
// the link is expired or was already used. The PKCE verifier lives in this
// browser, so the link has to be opened in the browser that asked for it.

export { AuthError } from './authInput'
export type { AuthErrorCode } from './authInput'

const RETURN_KEY = 'auth-return'
// The mail link usually opens in a new tab, where sessionStorage is empty, so
// the e-mail flow also leaves the route here for a short while.
const EMAIL_RETURN_KEY = 'auth-return-email'
const EMAIL_RETURN_MS = 60 * 60 * 1000

export type OAuthProvider = 'discord' | 'google'

export type AuthRedirect =
  { status: 'none' } | { status: 'returning' } | { status: 'error'; reason: 'denied' | 'failed' | 'expired' }

export async function startOAuthSignIn(provider: OAuthProvider, returnTo: string): Promise<void> {
  session.set(RETURN_KEY, returnTo)
  const { error } = await supabase().auth.signInWithOAuth({
    provider,
    options: { redirectTo: siteUrl() }
  })
  if (error) {
    session.set(RETURN_KEY, null)
    throw new AuthError(classifyAuthError(error))
  }
}

/** Kept so older callers keep working. */
export function startDiscordSignIn(returnTo: string): Promise<void> {
  return startOAuthSignIn('discord', returnTo)
}

/** Mails a one-time sign-in link. Creates the account on first use. */
export async function startEmailSignIn(email: string, returnTo: string): Promise<void> {
  const address = normalizeEmail(email)
  if (!isValidEmail(address) || address.length > EMAIL_MAX) throw new AuthError('invalid-email')

  session.set(RETURN_KEY, returnTo)
  local.set(EMAIL_RETURN_KEY, { route: returnTo, at: Date.now() })
  let error: unknown = null
  try {
    ;({ error } = await supabase().auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: siteUrl(), shouldCreateUser: true }
    }))
  } catch (err) {
    error = err
  }
  if (error) {
    session.set(RETURN_KEY, null)
    local.set(EMAIL_RETURN_KEY, null)
    throw new AuthError(classifyAuthError(error))
  }
}

/** The page to go back to after a sign-in, once. */
export function takeReturnRoute(): string | null {
  const route = session.get<string | null>(RETURN_KEY, null)
  const emailed = local.get<{ route: string; at: number } | null>(EMAIL_RETURN_KEY, null)
  session.set(RETURN_KEY, null)
  local.set(EMAIL_RETURN_KEY, null)
  if (route !== null) return route
  if (emailed && typeof emailed.route === 'string' && Date.now() - emailed.at < EMAIL_RETURN_MS) return emailed.route
  return null
}

/**
 * Call once, before the app renders. Reads a failed sign-in from the URL (in
 * the query string or the hash) and cleans it up so the router never sees it.
 */
export function readAuthRedirect(): AuthRedirect {
  const url = new URL(window.location.href)
  const hash = url.hash.replace(/^#/, '')
  const hashParams = hash.startsWith('/') ? null : new URLSearchParams(hash)
  const error = url.searchParams.get('error') ?? hashParams?.get('error') ?? null
  const errorCode = url.searchParams.get('error_code') ?? hashParams?.get('error_code') ?? null

  if (error) {
    const returnTo = takeReturnRoute() ?? '/'
    window.history.replaceState(null, '', `${url.pathname}#${returnTo}`)
    const reason = errorCode === 'otp_expired' ? 'expired' : error === 'access_denied' ? 'denied' : 'failed'
    return { status: 'error', reason }
  }
  if (url.searchParams.has('code')) return { status: 'returning' }
  return { status: 'none' }
}
