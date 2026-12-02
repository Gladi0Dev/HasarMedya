import { useSyncExternalStore } from 'react'

import { local } from '../lib/storage'

// Admin settings kept in this browser only (never in the repository or the
// built site). Today that is just the RAWG key used by the game search.

export interface AdminSettings {
  rawgKey: string
}

// Same storage key as v0.3, so a RAWG key saved there is kept.
const KEY = 'admin-connections'

let state: AdminSettings = { rawgKey: local.get<Partial<AdminSettings>>(KEY, {}).rawgKey ?? '' }
const listeners = new Set<() => void>()

export function saveAdminSettings(next: AdminSettings): void {
  state = next
  local.set(KEY, next)
  listeners.forEach((fn) => fn())
}

export function useAdminSettings(): AdminSettings {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => state,
    () => state
  )
}
