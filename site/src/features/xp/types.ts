/** What earns experience points. */
export type XpKind =
  /** Finishing a lesson (with or without a quiz). `ref` is the lesson id. */
  | 'lesson'
  /** Passing a lesson's quiz for the first time. `ref` is the lesson id. */
  | 'quiz'
  /** Finishing every lesson of a course. `ref` is the course id. */
  | 'course'
  /** Opening a forum thread. `ref` is the thread id. */
  | 'thread'
  /** Replying in the forum. `ref` is the post id. */
  | 'reply'
  /** Playing a trivia round. `ref` is the day, YYYY-MM-DD, so it counts once a day. */
  | 'trivia'
  /** Coming back on a new day while signed in. `ref` is the day (UTC). */
  | 'daily'
  /** Seven days in a row. `ref` is the day the streak reached seven. */
  | 'streak'
  /** Finishing the game wizard. `ref` is the day, so it counts once a day. */
  | 'wizard'
  /** Running the recording check. `ref` is the day, so it counts once a day. */
  | 'check'
  /** Completing the profile for the first time (a background picture). `ref` is 'first'. */
  | 'profile'

/** Points per event. The server uses the same numbers (supabase/xp.sql). */
export const XP_VALUES: Record<XpKind, number> = {
  lesson: 20,
  quiz: 30,
  course: 100,
  thread: 10,
  reply: 5,
  trivia: 10,
  daily: 5,
  streak: 50,
  wizard: 5,
  check: 10,
  profile: 15
}

/** Today as YYYY-MM-DD in the visitor's own time zone: the `ref` of once-a-day awards. */
export function dayRef(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** The most XP the forum (threads and replies together) gives in one day. */
export const FORUM_DAILY_CAP = 30

export interface XpEvent {
  kind: XpKind
  ref: string
  amount: number
  /** ISO time. */
  at: string
}

export interface XpSummary {
  /** Total XP. Zero when signed out. */
  xp: number
  /** The latest events, newest first. */
  recent: XpEvent[]
  /** The 'daily' days (YYYY-MM-DD) of about the last 90 days: enough to show a streak. Absent from an older server. */
  days?: string[]
  /** Every event since today began (the server's UTC day, or the demo's local day). Absent from an older server. */
  today?: XpEvent[]
}

export const EMPTY_XP: XpSummary = { xp: 0, recent: [] }
