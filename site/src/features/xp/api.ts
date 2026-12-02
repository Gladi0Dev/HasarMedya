import { backendEnabled } from '../backend/config'
import { localXpApi } from './localApi'
import { supabaseXpApi } from './supabaseApi'
import type { XpEvent, XpKind, XpSummary } from './types'

/**
 * Experience points. Two implementations, chosen the same way as the forum and the Academy:
 * - supabaseApi: the server is the only writer. Lessons, quizzes, courses and forum posts are awarded by
 *   database functions and triggers when the action itself happens; the browser can not add points;
 * - localApi: a demo that keeps points in this browser. It is not a score anyone else sees.
 *
 * Who is signed in comes from the forum (`forumApi.session()`).
 */
export interface XpApi {
  readonly mode: 'demo' | 'live'

  /** The signed-in member's points; zero and empty when signed out. */
  summary(): Promise<XpSummary>

  /**
   * Call right after an action that may earn points has succeeded.
   * Returns the events that were newly awarded (often one, sometimes none: an action counts once,
   * and the forum has a daily cap). Never throws; a failure returns an empty list.
   *
   * Demo: awards here. Live: the server has already awarded (only 'trivia' asks the server to),
   * so this reads what is new and reports it.
   */
  record(kind: XpKind, ref: string): Promise<XpEvent[]>

  /** Notifies when the points change; returns an unsubscribe function. */
  subscribe(fn: () => void): () => void
}

export const xpApi: XpApi = backendEnabled ? supabaseXpApi : localXpApi
