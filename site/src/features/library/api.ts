import { backendEnabled } from '../backend/config'
import { localLibraryApi } from './localApi'
import { supabaseLibraryApi } from './supabaseApi'
import type { Mark, MarkKind, MarkStatus } from './types'

/**
 * The member's marks on games and courses. Same pattern as the forum and the Academy:
 * - supabaseApi: the live table member_marks (supabase/library.sql), one member's rows only;
 * - localApi: this browser, used by the demo and by anyone not signed in.
 *
 * If the live table does not exist yet (the SQL was not run) the live implementation falls back to
 * this browser's storage and says so through `degraded()`.
 */
export interface LibraryApi {
  readonly mode: 'demo' | 'live'
  /** All marks of the signed-in member (or of this browser when signed out). Never throws for a missing table. */
  list(): Promise<Mark[]>
  /** Sets a mark, or with `null` removes it. Returns the new list. */
  set(kind: MarkKind, id: string, status: MarkStatus | null): Promise<Mark[]>
  /** True once the live table was found missing and marks are kept in this browser instead. */
  degraded(): boolean
  /** Notifies when marks or the session change; returns an unsubscribe function. */
  subscribe(fn: () => void): () => void
}

export const libraryApi: LibraryApi = backendEnabled ? supabaseLibraryApi : localLibraryApi
