import { supabase } from '../backend/supabase'
import { forumApi } from '../forum/api'
import type { XpApi } from './api'
import { EMPTY_XP, XP_VALUES, type XpEvent, type XpKind, type XpSummary } from './types'

// The live XP on Supabase. The database is the only writer (supabase/xp.sql):
// lessons, quizzes, courses, threads and replies are awarded by triggers when
// the action itself happens. This file only reads, and works out which events
// are new so the screen can say "+20 XP".

/** Same window as a transaction: events written together carry (nearly) the same time. */
const SAME_ACTION_MS = 5000

const listeners = new Set<() => void>()

/** The member the cache below belongs to. */
let cachedUser: string | null = null
/** Keys ("kind:ref") of the events already seen; null until a first read. */
let seen: Set<string> | null = null

const keyOf = (e: Pick<XpEvent, 'kind' | 'ref'>) => `${e.kind}:${e.ref}`

function emit() {
  listeners.forEach((fn) => fn())
}

/** Forgets what was seen when a different member (or nobody) is signed in. */
function syncUser(): string | null {
  const id = forumApi.session()?.id ?? null
  if (id !== cachedUser) {
    cachedUser = id
    seen = null
  }
  return id
}

const KINDS = Object.keys(XP_VALUES)

/** Keeps only well-formed events. */
function events(list: unknown): XpEvent[] {
  const out: XpEvent[] = []
  if (!Array.isArray(list)) return out
  for (const r of list as Array<Partial<XpEvent>>) {
    if (
      r &&
      typeof r.kind === 'string' &&
      KINDS.includes(r.kind) &&
      typeof r.ref === 'string' &&
      typeof r.amount === 'number' &&
      typeof r.at === 'string'
    ) {
      out.push({ kind: r.kind as XpKind, ref: r.ref, amount: r.amount, at: r.at })
    }
  }
  return out
}

/** Reads the summary from the server; null on any failure (so callers can tell "empty" from "failed"). */
async function read(): Promise<XpSummary | null> {
  try {
    const { data, error } = await supabase().rpc('xp_summary')
    if (error || !data || typeof data !== 'object') return null
    const raw = data as { xp?: unknown; recent?: unknown; days?: unknown; today?: unknown }
    const summary: XpSummary = { xp: typeof raw.xp === 'number' ? raw.xp : 0, recent: events(raw.recent) }
    // Older servers do not send these two; the client then works from `recent` alone.
    if (Array.isArray(raw.days)) summary.days = raw.days.filter((d): d is string => typeof d === 'string')
    if (Array.isArray(raw.today)) summary.today = events(raw.today)
    return summary
  } catch {
    return null
  }
}

/** Awards the browser asks the server for. The server picks the day; the ref the caller sends is not used. */
const CLAIMED: ReadonlySet<XpKind> = new Set<XpKind>(['daily', 'wizard', 'check', 'profile'])

export const supabaseXpApi: XpApi = {
  mode: 'live',

  async summary(): Promise<XpSummary> {
    try {
      if (!syncUser()) return EMPTY_XP
      const user = cachedUser
      const result = await read()
      if (!result) return EMPTY_XP
      // Only the very first read sets the baseline. Later reads leave it alone, so
      // record() can still report events that arrived after it.
      if (seen === null && user === cachedUser) seen = new Set(result.recent.map(keyOf))
      return result
    } catch {
      return EMPTY_XP
    }
  },

  async record(kind, ref): Promise<XpEvent[]> {
    try {
      const user = syncUser()
      if (!user) return []

      // A streak is worked out by the server, never asked for.
      if (kind === 'streak') return []

      // Trivia and the claims below are the awards the browser asks for. The server decides.
      if (kind === 'trivia' || CLAIMED.has(kind)) {
        // Know what is already there first, so an award that was given earlier is not reported as new.
        if (seen === null) await supabaseXpApi.summary()
        if (user !== syncUser()) return []
        try {
          // If the function is not installed yet the call fails quietly and nothing new is found.
          if (kind === 'trivia') await supabase().rpc('xp_award_trivia')
          else await supabase().rpc('xp_claim', { p_kind: kind })
        } catch {
          // Fall through: reading below simply finds nothing new.
        }
      }

      const result = await read()
      // The member may have changed while we waited.
      if (!result || user !== syncUser()) return []

      const known = seen
      seen = new Set(result.recent.map(keyOf))

      let fresh: XpEvent[]
      if (known) {
        fresh = result.recent.filter((e) => !known.has(keyOf(e)))
      } else {
        // No baseline yet: record() came before any summary(), and the action has
        // already happened, so the new rows are in this very read. Take the row the
        // caller is asking about, plus rows written with it (a passed quiz also
        // finishes the lesson and maybe the course).
        const own = result.recent.find((e) => e.kind === kind && e.ref === ref)
        if (!own) return []
        const from = Date.parse(own.at) - SAME_ACTION_MS
        fresh = result.recent.filter((e) => Date.parse(e.at) >= from)
      }
      if (fresh.length > 0) emit()
      return fresh
    } catch {
      return []
    }
  },

  subscribe(fn) {
    listeners.add(fn)
    // Signing in or out changes whose points are shown; the cache must not leak across members.
    const stopForum = forumApi.subscribe(() => {
      syncUser()
      fn()
    })
    return () => {
      listeners.delete(fn)
      stopForum()
    }
  }
}
