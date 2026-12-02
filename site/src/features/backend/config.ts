// Supabase settings come from environment variables (.env locally, repository
// variables on GitHub). The publishable key is meant to be public: what it may
// do is decided by the Row Level Security rules in supabase/schema.sql.

const env = import.meta.env

export const backend = {
  url: (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, ''),
  // New projects show a "publishable" key; older ones call the same thing the "anon" key.
  key: (env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || '').trim()
}

/** True when the site talks to Supabase: real accounts, shared forum, live content. */
export const backendEnabled = backend.url !== '' && backend.key !== ''

/** The address Discord must send people back to (Developer Portal → OAuth2 → Redirects). */
export const discordCallbackUrl = backendEnabled ? `${backend.url}/auth/v1/callback` : ''

/** This site's address without the #/route part. Supabase has to allow it as a redirect URL. */
export function siteUrl(): string {
  return window.location.origin + window.location.pathname
}
