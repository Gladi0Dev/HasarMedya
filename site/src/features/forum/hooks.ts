import { useEffect, useState, useSyncExternalStore } from 'react'

import type { Messages } from '../../i18n/en'
import { forumApi } from './api'
import { ForumError, type Profile } from './types'

/** The signed-in crew member, kept in sync with sign-in and sign-out. */
export function useSession(): Profile | null {
  return useSyncExternalStore(forumApi.subscribe, forumApi.session, () => null)
}

/** False while a stored sign-in is still being checked. */
export function useSessionReady(): boolean {
  return useSyncExternalStore(forumApi.subscribe, forumApi.ready, () => false)
}

/** Loads data and reloads when `key` changes or reload() is called. */
export function useLoad<T>(
  load: () => Promise<T>,
  key: string
): { data: T | undefined; error: unknown; reload: () => void } {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<unknown>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let alive = true
    load().then(
      (d) => {
        if (!alive) return
        setData(d)
        setError(null)
      },
      (err: unknown) => {
        if (alive) setError(err ?? new Error('failed'))
      }
    )
    return () => {
      alive = false
    }
    // `load` is a new function every render; `key` and `tick` decide when to reload.
  }, [key, tick])

  return { data, error, reload: () => setTick((n) => n + 1) }
}

/** Turns a ForumError into a sentence in the current language. */
export function errorText(t: Messages, err: unknown): string {
  if (err instanceof ForumError) {
    const message = t.forum.errors[err.code]
    return typeof message === 'function' ? message(err.limit ?? 0) : message
  }
  return t.forum.errors.failed
}
