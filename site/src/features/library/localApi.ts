import { local } from '../../lib/storage'
import { forumApi } from '../forum/api'
import type { LibraryApi } from './api'
import { type Mark, applyMark, cleanMarks } from './types'

// Browser storage: key `hasar:library`, an object with one list per member id
// ('guest' when nobody is signed in), so two people on one browser don't see each other's marks.

const KEY = 'library'
export const GUEST = 'guest'

type Store = Record<string, Mark[]>

function readStore(): Store {
  const raw = local.get<unknown>(KEY, {})
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Store = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) out[k] = cleanMarks(v)
  return out
}

function writeStore(store: Store) {
  const entries = Object.entries(store).filter(([, v]) => v.length > 0)
  local.set(KEY, entries.length ? Object.fromEntries(entries) : null)
}

export const bucketOf = (userId: string | null | undefined) => userId || GUEST

export function readBucket(bucket: string): Mark[] {
  return readStore()[bucket] ?? []
}

export function writeBucket(bucket: string, marks: Mark[]) {
  const store = readStore()
  store[bucket] = marks
  writeStore(store)
}

const listeners = new Set<() => void>()
export const notifyLibrary = () => listeners.forEach((fn) => fn())

export const localLibraryApi: LibraryApi = {
  mode: 'demo',
  async list() {
    return readBucket(bucketOf(forumApi.session()?.id))
  },
  async set(kind, id, status) {
    const bucket = bucketOf(forumApi.session()?.id)
    const next = applyMark(readBucket(bucket), kind, id, status, new Date().toISOString())
    writeBucket(bucket, next)
    notifyLibrary()
    return next
  },
  degraded: () => false,
  subscribe(fn) {
    listeners.add(fn)
    const off = forumApi.subscribe(fn)
    return () => {
      listeners.delete(fn)
      off()
    }
  }
}
