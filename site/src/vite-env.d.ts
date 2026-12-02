/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL, e.g. https://abcd1234.supabase.co */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase publishable key (sb_publishable_...). Public by design. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
  /** Older projects: the "anon" key; used when no publishable key is set. */
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
