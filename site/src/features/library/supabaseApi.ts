import { supabase } from '../backend/supabase'
import { forumApi } from '../forum/api'
import type { LibraryApi } from './api'
import { GUEST, bucketOf, localLibraryApi, notifyLibrary, readBucket, writeBucket } from './localApi'
import { type Mark, type MarkKind, type MarkStatus, applyMark, cleanMarks, mergeMarks } from './types'

// The live library: table member_marks (supabase/library.sql). Row Level Security lets a member read and
// write only their own rows. If the table isn't there yet, everything keeps working from this browser's
// storage and degraded() turns true, so the UI can say so once.

let missing = false
/** Users whose local marks were already moved up this session. */
const moved = new Set<string>()

interface Row {
  item_kind: string
  item_id: string
  status: string
  updated_at: string
}

/** 42P01 / PGRST205: the table does not exist (the SQL has not been run). */
export function isMissingTable(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  if (error.code === '42P01' || error.code === 'PGRST205') return true
  const message = error.message ?? ''
  return /member_marks/i.test(message) && /(does not exist|schema cache|not find)/i.test(message)
}

const fromRows = (rows: Row[]): Mark[] =>
  cleanMarks(rows.map((r) => ({ kind: r.item_kind, id: r.item_id, status: r.status, at: r.updated_at })))

/** Moves marks made in this browser (signed out, or while the table was missing) up to the member's rows. The server's rows win. */
async function moveLocalUp(userId: string, server: Mark[]): Promise<Mark[]> {
  if (moved.has(userId)) return server
  const mine = mergeMarks(readBucket(userId), readBucket(GUEST))
  const extra = mine.filter((m) => !server.some((s) => s.kind === m.kind && s.id === m.id))
  if (extra.length) {
    const { error } = await supabase()
      .from('member_marks')
      .upsert(
        extra.map((m) => ({ user_id: userId, item_kind: m.kind, item_id: m.id, status: m.status, updated_at: m.at || new Date().toISOString() })),
        { onConflict: 'user_id,item_kind,item_id', ignoreDuplicates: true }
      )
    if (error) {
      if (isMissingTable(error)) missing = true
      return server
    }
  }
  if (mine.length) {
    writeBucket(userId, [])
    writeBucket(GUEST, [])
  }
  moved.add(userId)
  return mergeMarks(server, extra)
}

export const supabaseLibraryApi: LibraryApi = {
  mode: 'live',
  async list() {
    const me = forumApi.session()
    if (!me || missing) return localLibraryApi.list()
    try {
      const { data, error } = await supabase().from('member_marks').select('item_kind,item_id,status,updated_at').eq('user_id', me.id)
      if (error) {
        if (isMissingTable(error)) {
          missing = true
          return localLibraryApi.list()
        }
        throw error
      }
      return await moveLocalUp(me.id, fromRows((data ?? []) as Row[]))
    } catch {
      // Offline or a transient error: show what this browser has rather than nothing.
      return readBucket(bucketOf(me.id))
    }
  },
  async set(kind: MarkKind, id: string, status: MarkStatus | null) {
    const me = forumApi.session()
    if (!me || missing) return localLibraryApi.set(kind, id, status)
    const table = supabase().from('member_marks')
    const { error } =
      status === null
        ? await table.delete().eq('user_id', me.id).eq('item_kind', kind).eq('item_id', id)
        : await table.upsert(
            { user_id: me.id, item_kind: kind, item_id: id, status, updated_at: new Date().toISOString() },
            { onConflict: 'user_id,item_kind,item_id' }
          )
    if (error) {
      if (isMissingTable(error)) {
        missing = true
        return localLibraryApi.set(kind, id, status)
      }
      throw error
    }
    notifyLibrary()
    return applyMark(await supabaseLibraryApi.list(), kind, id, status, new Date().toISOString())
  },
  degraded: () => missing,
  subscribe: (fn) => localLibraryApi.subscribe(fn)
}
