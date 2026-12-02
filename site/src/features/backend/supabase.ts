import { type SupabaseClient, createClient } from '@supabase/supabase-js'

import { backend, backendEnabled } from './config'

let client: SupabaseClient | null = null

/**
 * The shared Supabase client. Created on first use, after main.tsx has had a
 * chance to read sign-in errors from the URL.
 */
export function supabase(): SupabaseClient {
  if (!backendEnabled) throw new Error('Supabase is not configured')
  if (!client) {
    client = createClient(backend.url, backend.key, {
      auth: {
        // PKCE returns `?code=` in the query string, which leaves the #/route alone.
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  }
  return client
}
