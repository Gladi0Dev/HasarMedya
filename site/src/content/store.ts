import { useSyncExternalStore } from 'react'

import { backendEnabled } from '../features/backend/config'
import { supabase } from '../features/backend/supabase'
import { CONTENT_KEYS, type Content, type ContentKey } from './types'

// Where the site's content comes from, and where the admin panel saves it:
//
// - live:   Supabase is connected. Saves go to the `site_content` table and are
//           on the site immediately, for everyone. The files in
//           public/content/ are the starting point and the fallback.
// - local:  `npm run dev` without Supabase. Saves are written straight into
//           public/content/*.json on this computer (see vite.config.ts).
// - static: a built site without Supabase. Content is read-only.

export type ContentMode = 'live' | 'local' | 'static'

export const contentMode: ContentMode = backendEnabled ? 'live' : import.meta.env.DEV ? 'local' : 'static'

export interface ContentState {
  status: 'loading' | 'ready' | 'error'
  content?: Content
  /** Files whose current version came from the database. */
  fromDatabase: ContentKey[]
  /** True when Supabase couldn't be reached and the files were used instead. */
  databaseOffline: boolean
}

let state: ContentState = { status: 'loading', fromDatabase: [], databaseOffline: false }
const listeners = new Set<() => void>()

function set(next: Partial<ContentState>) {
  state = { ...state, ...next }
  listeners.forEach((fn) => fn())
}

function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function contentUrl(key: ContentKey): string {
  return `${import.meta.env.BASE_URL}content/${key}.json`
}

async function loadFiles(): Promise<Content> {
  const entries = await Promise.all(
    CONTENT_KEYS.map(async (key) => {
      const res = await fetch(contentUrl(key), { cache: 'no-cache' })
      if (!res.ok) throw new Error(`${key}.json: ${res.status}`)
      return [key, await res.json()] as const
    })
  )
  return Object.fromEntries(entries) as unknown as Content
}

async function loadDatabase(): Promise<Partial<Content> | null> {
  try {
    // No retries and a short timeout: if the server is down, the site opens with the files instead of waiting.
    const { data, error } = await supabase()
      .from('site_content')
      .select('key,data')
      .retry(false)
      .abortSignal(AbortSignal.timeout(5000))
    if (error) return null
    const rows = data as Array<{ key: ContentKey; data: unknown }>
    return Object.fromEntries(rows.filter((r) => CONTENT_KEYS.includes(r.key)).map((r) => [r.key, r.data]))
  } catch {
    return null
  }
}

let loading: Promise<void> | null = null

/** Loads all content once. Safe to call repeatedly. */
export function loadContent(): Promise<void> {
  if (!loading) {
    loading = (async () => {
      const [files, db] = await Promise.all([loadFiles(), contentMode === 'live' ? loadDatabase() : null])
      const content = { ...files, ...(db ?? {}) } as Content
      set({
        status: 'ready',
        content,
        fromDatabase: db ? (Object.keys(db) as ContentKey[]) : [],
        databaseOffline: contentMode === 'live' && db === null
      })
    })().catch(() => {
      loading = null
      set({ status: 'error' })
    })
  }
  return loading
}

/** Content for the pages. */
export function useContent(): Content | undefined {
  return useSyncExternalStore(subscribe, () => state.content, () => state.content)
}

/** The full state, for the app shell and the admin panel. */
export function useContentState(): ContentState {
  return useSyncExternalStore(subscribe, () => state, () => state)
}

export type SaveErrorCode = 'forbidden' | 'network' | 'read-only' | 'failed'

export class ContentSaveError extends Error {
  constructor(public code: SaveErrorCode) {
    super(code)
  }
}

export function serialize(value: unknown): string {
  return JSON.stringify(value, null, 2) + '\n'
}

/** Saves one content file and shows it on the site straight away. */
export async function saveContent<K extends ContentKey>(key: K, value: Content[K]): Promise<void> {
  if (contentMode === 'static') throw new ContentSaveError('read-only')

  if (contentMode === 'live') {
    let result
    try {
      result = await supabase().from('site_content').upsert({ key, data: value }).select('key')
    } catch {
      throw new ContentSaveError('network')
    }
    const { data, error } = result
    if (error) throw new ContentSaveError(error.code === '42501' ? 'forbidden' : /fetch/i.test(error.message) ? 'network' : 'failed')
    if (!data?.length) throw new ContentSaveError('forbidden')
  } else {
    // Development server: write public/content/<key>.json on this computer.
    let res: Response
    try {
      res = await fetch(`/__content/${key}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Hasar-Admin': '1' },
        body: serialize(value)
      })
    } catch {
      throw new ContentSaveError('network')
    }
    if (!res.ok) throw new ContentSaveError(res.status === 404 ? 'read-only' : 'failed')
  }

  if (state.content) {
    set({
      content: { ...state.content, [key]: value },
      fromDatabase: contentMode === 'live' && !state.fromDatabase.includes(key) ? [...state.fromDatabase, key] : state.fromDatabase
    })
  }
}
