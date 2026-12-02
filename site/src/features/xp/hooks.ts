import { useEffect, useState } from 'react'

import type { Messages } from '../../i18n/en'
import { session } from '../../lib/storage'
import { showToast } from '../../lib/toast'
import { useT } from '../../i18n'
import { useSession } from '../forum/hooks'
import { xpApi } from './api'
import { type Rank, levelFromXp, levelProgress, rankFromLevel } from './level'
import { todayKey } from './quests'
import { STREAK_LENGTH, streakFromDays } from './streak'
import { EMPTY_XP, type XpEvent, type XpKind, type XpSummary, dayRef } from './types'

/**
 * The signed-in member's points. Refreshes when points or the session change.
 * Signed out: EMPTY_XP.
 */
export function useXp(): XpSummary {
  const me = useSession()
  const [summary, setSummary] = useState<XpSummary>(EMPTY_XP)
  const [tick, setTick] = useState(0)

  useEffect(() => xpApi.subscribe(() => setTick((n) => n + 1)), [])

  useEffect(() => {
    if (!me) {
      setSummary(EMPTY_XP)
      return
    }
    let alive = true
    xpApi.summary().then(
      (s) => {
        if (alive) setSummary(s)
      },
      () => {
        // A failed read keeps what is on screen; points are never essential to the page.
      }
    )
    return () => {
      alive = false
    }
  }, [tick, me?.id])

  return me ? summary : EMPTY_XP
}

export interface LevelInfo {
  xp: number
  level: number
  rank: Rank
  /** XP earned inside the current level. */
  current: number
  /** XP the current level takes in all. */
  needed: number
}

export function useLevel(): LevelInfo {
  const { xp } = useXp()
  const { level, current, needed } = levelProgress(xp)
  return { xp, level, rank: rankFromLevel(level), current, needed }
}

/**
 * Call right after an action that may earn points has succeeded. Safe to call as
 * `void awardXp(...)`: it never throws. `t` is passed in because this is not a hook.
 *
 * Shows a "+N XP" toast. If the total crossed a level boundary, a separate and more visible
 * "level up" toast follows (naming the new rank when the rank changed).
 * The levels come from the total after the call minus what was gained, so demo and live report alike.
 */
export async function awardXp(t: Messages, kind: XpKind, ref: string): Promise<void> {
  return awardXpAll(t, [[kind, ref]])
}

/**
 * Awards everything one action earned (a passed quiz is a lesson, a quiz and maybe a course) and reports it
 * once: a single "+N XP" toast naming what counted, and at most one level-up toast for the level reached.
 * The events are recorded one after another, never at the same time. Never throws.
 */
export async function awardXpAll(t: Messages, wanted: ReadonlyArray<readonly [XpKind, string]>): Promise<void> {
  try {
    const events: XpEvent[] = []
    for (const [kind, ref] of wanted) {
      for (const e of await xpApi.record(kind, ref)) {
        // The live server can report the same new row to two calls in a row; count it once.
        if (!events.some((seen) => seen.kind === e.kind && seen.ref === e.ref)) events.push(e)
      }
    }
    if (events.length === 0) return

    // A streak gets its own, more visible toast; everything else is one "+N XP" toast.
    const streak = events.find((e) => e.kind === 'streak')
    const rest = events.filter((e) => e.kind !== 'streak')

    // The total after the calls always includes these events: the demo awards inside record(),
    // the live server awarded just before it. So the total before is after minus what was gained.
    const gained = events.reduce((sum, e) => sum + e.amount, 0)
    if (rest.length > 0) {
      const sum = rest.reduce((n, e) => n + e.amount, 0)
      showToast(t.xp.gained(sum, [...new Set(rest.map((e) => t.xp.kinds[e.kind]))].join(', ')))
    }

    const after = await xpApi.summary().then(
      (s) => ({ xp: s.xp, days: s.days }),
      () => null
    )
    if (streak) showToast(t.quests.streakToast(streakDays(after?.days), streak.amount), 'level', 7000)
    if (after === null) return
    const before = Math.max(0, after.xp - gained)
    const from = levelFromXp(before)
    const to = levelFromXp(after.xp)
    if (to <= from) return
    const oldRank = rankFromLevel(from)
    const newRank = rankFromLevel(to)
    showToast(
      newRank !== oldRank ? t.xp.rankUp(to, t.xp.ranks[newRank]) : t.xp.levelUp(to),
      'level',
      7000
    )
  } catch {
    // Points are a bonus; a failure here must never break the action that earned them.
  }
}

/** The streak length for the toast: the real run when the summary lists the days, never under 7. */
function streakDays(days: string[] | undefined): number {
  const count = days ? streakFromDays(days, todayKey(xpApi.mode === 'live')).count : 0
  return Math.max(count, STREAK_LENGTH)
}

/**
 * Once a day, while signed in: the daily visit award. Mount it once, high in the page.
 * A tab-session flag keeps it from asking again on every render or page change; the
 * server (or the demo) gives the award once a day anyway, so a repeat would add nothing.
 */
export function useDailyVisit(): void {
  const t = useT()
  const me = useSession()
  const id = me?.id

  useEffect(() => {
    if (!id) return
    const flag = `${id}:${dayRef()}`
    if (session.get<string | null>('xp-daily', null) === flag) return
    session.set('xp-daily', flag)
    void awardXp(t, 'daily', dayRef())
    // t is read once for the toast text; the language is not a reason to ask again.
  }, [id])
}
