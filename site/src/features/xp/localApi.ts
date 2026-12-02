import { local } from '../../lib/storage'
import { forumApi } from '../forum/api'
import type { XpApi } from './api'
import { STREAK_LENGTH, streakFromDays } from './streak'
import { EMPTY_XP, FORUM_DAILY_CAP, XP_VALUES, dayRef, type XpEvent, type XpKind, type XpSummary } from './types'

// Demo data layer: points are kept in this browser, per signed-in forum member.
// It is not a score anyone else sees. The live site awards on the server
// (supabase/xp.sql), where the browser can not add points at all.

interface Entry {
  /** Total XP. Kept apart from `events` so trimming the list never loses points. */
  total: number
  /** Newest last, trimmed to MAX_EVENTS. */
  events: XpEvent[]
  /** Every "kind:ref" already awarded. Never trimmed, so "once only" holds forever. */
  given: string[]
  /** Forum XP given on one local calendar day. */
  forum: { day: string; xp: number }
}

/** user id -> entry. */
type Store = Record<string, Entry>

const KEY = 'xp'
const MAX_EVENTS = 200
const RECENT = 20
const KINDS = Object.keys(XP_VALUES) as XpKind[]
const FORUM_KINDS: ReadonlySet<XpKind> = new Set<XpKind>(['thread', 'reply'])
/** Awards the browser asks for, as on the live server (xp_claim): the day is today's, whatever ref came in. */
const CLAIMED_DAILY: ReadonlySet<XpKind> = new Set<XpKind>(['daily', 'wizard', 'check'])
/** How many days of 'daily' the summary lists (the server lists 90). */
const DAYS_LISTED = 90
const listeners = new Set<() => void>()

function load(): Store {
  const saved = local.get<Store | null>(KEY, null)
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}
}

/** A stored entry with every field checked, so a damaged value never throws later. */
function entryOf(store: Store, userId: string): Entry {
  const raw: Partial<Entry> | undefined = store[userId]
  return {
    total: typeof raw?.total === 'number' && Number.isFinite(raw.total) && raw.total > 0 ? Math.floor(raw.total) : 0,
    events: Array.isArray(raw?.events) ? raw.events : [],
    given: Array.isArray(raw?.given) ? raw.given : [],
    forum: {
      day: typeof raw?.forum?.day === 'string' ? raw.forum.day : '',
      xp: typeof raw?.forum?.xp === 'number' && raw.forum.xp > 0 ? raw.forum.xp : 0
    }
  }
}

/** The member's local calendar day, YYYY-MM-DD. */
function today(): string {
  return dayRef()
}

/** The days with a 'daily' award, newest first. Read from `given`, which is never trimmed. */
function dailyDays(entry: Entry): string[] {
  return entry.given
    .filter((k) => k.startsWith('daily:'))
    .map((k) => k.slice('daily:'.length))
    .sort()
    .reverse()
    .slice(0, DAYS_LISTED)
}

function emit() {
  listeners.forEach((fn) => fn())
}

export const localXpApi: XpApi = {
  mode: 'demo',

  async summary(): Promise<XpSummary> {
    try {
      const userId = forumApi.session()?.id
      if (!userId) return EMPTY_XP
      const entry = entryOf(load(), userId)
      const day = today()
      return {
        xp: entry.total,
        recent: entry.events.slice(-RECENT).reverse(),
        days: dailyDays(entry),
        today: entry.events.filter((e) => dayRef(new Date(e.at)) === day).reverse()
      }
    } catch {
      return EMPTY_XP
    }
  },

  async record(kind, ref): Promise<XpEvent[]> {
    try {
      const me = forumApi.session()
      const userId = me?.id
      if (!userId || !KINDS.includes(kind)) return []
      // A streak is worked out below, never asked for.
      if (kind === 'streak') return []

      const day = today()
      if (CLAIMED_DAILY.has(kind)) ref = day
      else if (kind === 'profile') {
        // Only once a background picture is chosen, and only ever once.
        if (!me?.banner) return []
        ref = 'first'
      }
      if (!ref) return []

      const store = load()
      const entry = entryOf(store, userId)
      const key = `${kind}:${ref}`
      if (entry.given.includes(key)) return []

      let amount = XP_VALUES[kind]
      if (FORUM_KINDS.has(kind)) {
        const used = entry.forum.day === day ? entry.forum.xp : 0
        // Give what is left of the daily allowance, even when it is less than the full amount.
        amount = Math.min(amount, Math.max(FORUM_DAILY_CAP - used, 0))
        if (amount <= 0) return []
        entry.forum = { day, xp: used + amount }
      }

      const give = (k: XpKind, r: string, a: number): XpEvent => {
        const event: XpEvent = { kind: k, ref: r, amount: a, at: new Date().toISOString() }
        entry.given.push(`${k}:${r}`)
        entry.events = [...entry.events, event].slice(-MAX_EVENTS)
        entry.total += a
        return event
      }

      const events = [give(kind, ref, amount)]
      if (kind === 'daily') {
        const { count } = streakFromDays(dailyDays(entry), day)
        const streakKey = `streak:${day}`
        if (count > 0 && count % STREAK_LENGTH === 0 && !entry.given.includes(streakKey)) {
          events.push(give('streak', day, XP_VALUES.streak))
        }
      }

      store[userId] = entry
      local.set(KEY, store)
      emit()
      return events
    } catch {
      return []
    }
  },

  subscribe(fn) {
    listeners.add(fn)
    // Signing in or out changes whose points are shown.
    const stopForum = forumApi.subscribe(fn)
    return () => {
      listeners.delete(fn)
      stopForum()
    }
  }
}
