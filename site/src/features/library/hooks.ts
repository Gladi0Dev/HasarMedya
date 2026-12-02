import { useCallback, useEffect, useSyncExternalStore } from 'react'

import { useT } from '../../i18n'
import { showToast } from '../../lib/toast'
import { libraryApi } from './api'
import { type Mark, type MarkKind, type MarkStatus, applyMark } from './types'

// One shared copy of the member's marks for every card on the page, so ten game cards do not
// make ten requests. The first mounted hook starts it, the last one to leave stops it.

let marks: Mark[] = []
let loaded = false
let users = 0
let off: (() => void) | null = null
let warned = false
let token = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((fn) => fn())

async function refresh() {
  const mine = ++token
  try {
    const next = await libraryApi.list()
    if (mine !== token) return
    marks = next
  } catch {
    // Keep what is shown; marks are never essential to a page.
  }
  loaded = true
  emit()
}

function start() {
  if (users++ === 0) {
    off = libraryApi.subscribe(() => void refresh())
    void refresh()
  }
}

function stop() {
  if (--users === 0) {
    off?.()
    off = null
    loaded = false
    marks = []
  }
}

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export interface UseMarks {
  marks: Mark[]
  /** False until the first read has finished. */
  ready: boolean
  /** Sets a mark, or with null removes it. Updates the screen at once and puts it back if saving fails. */
  set: (kind: MarkKind, id: string, status: MarkStatus | null) => Promise<void>
}

/** The signed-in member's marks (this browser's when signed out). */
export function useMarks(): UseMarks {
  const t = useT()
  const list = useSyncExternalStore(subscribe, () => marks, () => marks)
  const ready = useSyncExternalStore(subscribe, () => loaded, () => false)

  useEffect(() => {
    start()
    return stop
  }, [])

  const set = useCallback(
    async (kind: MarkKind, id: string, status: MarkStatus | null) => {
      const before = marks
      marks = applyMark(marks, kind, id, status, new Date().toISOString())
      emit()
      try {
        marks = await libraryApi.set(kind, id, status)
        emit()
        if (libraryApi.degraded() && !warned) {
          warned = true
          showToast(t.library.degraded)
        }
      } catch {
        marks = before
        emit()
        showToast(t.library.saveFailed, 'error')
      }
    },
    [t]
  )

  return { marks: list, ready, set }
}
