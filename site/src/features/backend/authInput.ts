// Pure helpers for the sign-in options: e-mail checks and the mapping from
// Supabase Auth errors to a small set of codes the screen can translate.

export type AuthErrorCode = 'invalid-email' | 'provider-disabled' | 'rate-limited' | 'network' | 'failed'

/** A sign-in failure the sign-in screen can show in the current language. */
export class AuthError extends Error {
  constructor(public code: AuthErrorCode) {
    super(code)
  }
}

export const EMAIL_MAX = 254

/** Trimmed and lower-cased, which is how Supabase Auth stores addresses. */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase()
}

/**
 * A deliberately loose shape check (something@something.tld, no spaces). Only
 * the mail server can say whether an address works; this just catches typos
 * before a request is spent on them.
 */
export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw)
  if (email.length > EMAIL_MAX) return false
  return /^[^\s@]+@[^\s@.][^\s@]*\.[^\s@.]{2,}$/.test(email)
}

interface ErrorLike {
  status?: number
  code?: string
  message?: string
  name?: string
}

/** Maps a supabase-js auth error to a code. Unknown errors become 'failed'. */
export function classifyAuthError(error: unknown): AuthErrorCode {
  const e = (error ?? {}) as ErrorLike
  const code = (e.code ?? '').toLowerCase()
  const message = (e.message ?? '').toLowerCase()

  if (e.status === 429 || code.startsWith('over_') || /rate limit|too many/.test(message)) return 'rate-limited'
  if (
    code === 'email_provider_disabled' ||
    code === 'provider_disabled' ||
    code === 'signup_disabled' ||
    /provider is not enabled|provider is disabled|signups? not allowed/.test(message)
  ) {
    return 'provider-disabled'
  }
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'invalid-email'
  // supabase-js reports an unreachable server as status 0 / AuthRetryableFetchError.
  if (e.status === 0 || e.name === 'AuthRetryableFetchError' || /failed to fetch|network|load failed/.test(message)) {
    return 'network'
  }
  return 'failed'
}
