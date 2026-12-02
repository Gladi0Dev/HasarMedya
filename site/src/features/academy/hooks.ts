import { useCallback, useEffect, useState } from 'react'

import type { Messages } from '../../i18n/en'
import { useI18n } from '../../i18n'
import { useSession } from '../forum/hooks'
import { academyApi } from './api'
import { AcademyError, type Localized, type Progress } from './types'

/** Text in the given language, falling back to English. */
export function pick(text: Localized, locale: string): string {
  const value = (text as unknown as Record<string, string | undefined>)[locale]
  return value && value.trim() ? value : text.en
}

/** Returns a function that turns a Localized value into the current language. */
export function useLocalized(): (text: Localized) => string {
  const { locale } = useI18n()
  return useCallback((text: Localized) => pick(text, locale), [locale])
}

/**
 * The signed-in learner's progress in a course. Null while loading; an empty
 * progress when signed out. Refreshes when progress or the session changes.
 */
export function useProgress(courseId: string): Progress | null {
  const me = useSession()
  const [progress, setProgress] = useState<Progress | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => academyApi.subscribe(() => setTick((n) => n + 1)), [])

  useEffect(() => {
    let alive = true
    academyApi.progress(courseId).then(
      (p) => {
        if (alive) setProgress(p)
      },
      () => {
        // A failed progress read just shows no progress; the page itself still works.
        if (alive) setProgress({ courseId, completedLessons: [] })
      }
    )
    return () => {
      alive = false
    }
  }, [courseId, tick, me?.id])

  return progress
}

/**
 * How many instructor applications wait for a decision, for the admin tab's badge.
 * Null while unknown (loading, failed, or `enabled` is false). Refreshes after every decision.
 */
export function usePendingApplications(enabled: boolean): number | null {
  const [count, setCount] = useState<number | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => academyApi.subscribe(() => setTick((n) => n + 1)), [])

  useEffect(() => {
    if (!enabled) return
    let alive = true
    academyApi.applications('pending').then(
      (list) => {
        if (alive) setCount(list.length)
      },
      () => {
        // A badge that fails to load is just left out; the tab itself shows the error.
        if (alive) setCount(null)
      }
    )
    return () => {
      alive = false
    }
  }, [enabled, tick])

  return enabled ? count : null
}

/** Turns an AcademyError into a sentence in the current language. */
export function academyErrorText(t: Messages, err: unknown): string {
  if (err instanceof AcademyError) return t.academy.errors[err.code]
  return t.academy.errors.failed
}
