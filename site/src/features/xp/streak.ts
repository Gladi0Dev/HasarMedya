import type { XpEvent } from './types'

/** Days in a row that earn the streak award. Same number as the server (supabase/xp.sql). */
export const STREAK_LENGTH = 7

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/

/** A YYYY-MM-DD day moved by `by` days; pure calendar arithmetic, no time zone involved. */
export function shiftDay(day: string, by: number): string {
  const m = DAY.exec(day)
  if (!m) return day
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + by))
  return d.toISOString().slice(0, 10)
}

/** The last `n` days ending at `today`, oldest first. */
export function lastDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => shiftDay(today, i - n + 1))
}

export interface Streak {
  /** Days in a row. A run that ends yesterday still counts: today is not over yet. */
  count: number
  /** Whether today already has its visit. */
  doneToday: boolean
}

/** The run of consecutive days in `days` (YYYY-MM-DD, any order, duplicates fine) ending today or yesterday. */
export function streakFromDays(days: Iterable<string>, today: string): Streak {
  const have = new Set(days)
  const doneToday = have.has(today)
  let day = doneToday ? today : shiftDay(today, -1)
  let count = 0
  while (have.has(day) && count < 4000) {
    count++
    day = shiftDay(day, -1)
  }
  return { count, doneToday }
}

/** The same from XP events: only the 'daily' ones count, their `ref` is the day. */
export function streakFromEvents(events: ReadonlyArray<Pick<XpEvent, 'kind' | 'ref'>>, today: string): Streak {
  return streakFromDays(
    events.filter((e) => e.kind === 'daily').map((e) => e.ref),
    today
  )
}

/** Days still to go until the next streak award (1 to 7; 7 when the run has just paid out or is empty). */
export function daysToStreakAward(count: number): number {
  return STREAK_LENGTH - (count % STREAK_LENGTH)
}
