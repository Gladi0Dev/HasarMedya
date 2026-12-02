import type { XpEvent, XpKind } from './types'
import { XP_VALUES } from './types'

/** The goals of one day. Each is something the member does on the site, not a promise to do it. */
export type QuestId = 'daily' | 'trivia' | 'wizard' | 'check' | 'reply' | 'lesson'

export interface Quest {
  id: QuestId
  /** The XP kind that marks it done. */
  kind: XpKind
  xp: number
  /** Where to go to do it; null when it happens on its own (the visit). */
  to: string | null
  done: boolean
}

/** Day-keyed kinds carry the day in `ref`; the others are told apart by when they happened. */
const BY_REF: ReadonlySet<XpKind> = new Set<XpKind>(['daily', 'trivia', 'wizard', 'check'])

const DEFS: ReadonlyArray<readonly [QuestId, XpKind, string | null]> = [
  ['daily', 'daily', null],
  ['trivia', 'trivia', '/trivia'],
  ['wizard', 'wizard', '/wizard'],
  ['check', 'check', '/academy/check'],
  ['reply', 'reply', '/forum'],
  ['lesson', 'lesson', '/academy']
]

/** The day of an ISO time, YYYY-MM-DD, in UTC (the live server's day) or in local time (the demo's). */
export function dayOfIso(iso: string, utc: boolean): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return utc
    ? d.toISOString().slice(0, 10)
    : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Today's day key in the same time zone the server (or the demo) uses for its once-a-day awards. */
export function todayKey(utc: boolean, now: Date = new Date()): string {
  return dayOfIso(now.toISOString(), utc)
}

/** Which of today's goals the events show as done. Pure: `today` and `utc` come from the caller. */
export function questStatus(events: ReadonlyArray<XpEvent>, today: string, utc: boolean): Quest[] {
  return DEFS.map(([id, kind, to]) => ({
    id,
    kind,
    xp: XP_VALUES[kind],
    to,
    done: events.some((e) =>
      e.kind === kind && (BY_REF.has(kind) ? e.ref === today : dayOfIso(e.at, utc) === today)
    )
  }))
}

/** Merges event lists, newest list first, keeping one copy of each (kind, ref). */
export function mergeEvents(...lists: ReadonlyArray<ReadonlyArray<XpEvent> | undefined>): XpEvent[] {
  const seen = new Set<string>()
  const out: XpEvent[] = []
  for (const list of lists) {
    for (const e of list ?? []) {
      const key = `${e.kind}:${e.ref}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push(e)
    }
  }
  return out
}
