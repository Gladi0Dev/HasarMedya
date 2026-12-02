import { supabase } from '../backend/supabase'

// Covers are read and written apart from the main course and lesson queries on purpose:
// until supabase/academy-covers.sql has been run the column does not exist, and adding it
// to the shared select lists would break the whole Academy (same pattern as forum/banners.ts).

type Table = 'academy_courses' | 'academy_lessons'
type PgError = { code?: string; message?: string } | null

let missing = false

function isMissingColumn(error: NonNullable<PgError>): boolean {
  // 42703 / PGRST204: column not created yet.
  return error.code === '42703' || error.code === 'PGRST204' || /cover/i.test(error.message ?? '')
}

/** Covers by row id. Never throws; an empty map when the column is not there. */
export async function fetchCovers(table: Table, ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  const wanted = [...new Set(ids.filter(Boolean))]
  if (missing || wanted.length === 0) return out
  try {
    const { data, error } = await supabase().from(table).select('id, cover').in('id', wanted)
    if (error) {
      // A column error means "not created yet": do not ask again this session. Other errors: no covers now.
      if (isMissingColumn(error)) missing = true
      return out
    }
    for (const row of (data ?? []) as Array<{ id: string; cover: string | null }>) {
      if (row.cover) out.set(row.id, row.cover)
    }
  } catch {
    // Offline or not configured: no covers.
  }
  return out
}

/** `item` with its cover from `covers`, if it has one. */
export function withCover<T extends { id: string }>(item: T, covers: Map<string, string>): T {
  const cover = covers.get(item.id)
  return cover ? { ...item, cover } : item
}

/**
 * Writes one row's cover ('' clears it). `unsaved` is true when the cover could not be stored because the
 * column does not exist yet; `error` is any other failure for the caller to turn into an AcademyError.
 */
export async function writeCover(table: Table, id: string, cover: string): Promise<{ unsaved: boolean; error: PgError }> {
  if (missing) return { unsaved: cover !== '', error: null }
  try {
    const { error } = await supabase()
      .from(table)
      .update({ cover: cover || null })
      .eq('id', id)
    if (error && isMissingColumn(error)) {
      missing = true
      return { unsaved: cover !== '', error: null }
    }
    return { unsaved: false, error }
  } catch {
    return { unsaved: false, error: { message: 'failed' } }
  }
}
