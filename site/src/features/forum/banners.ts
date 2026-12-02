import { isBannerKey } from '../../config/banners'
import { supabase } from '../backend/supabase'

// Profile backgrounds are read apart from the main profile queries on purpose:
// until supabase/banners.sql has been run the column doesn't exist, and adding
// it to the shared select lists would break the whole forum. Any failure here
// just means "no backgrounds".

let missing = false

/** Backgrounds by profile id. Never throws; an empty map when the column isn't there. */
export async function fetchBanners(ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  const wanted = [...new Set(ids.filter(Boolean))]
  if (missing || wanted.length === 0) return out
  try {
    const { data, error } = await supabase().from('profiles').select('id,banner').in('id', wanted)
    if (error) {
      // 42703 / PGRST204: column not created yet. Don't ask again this session.
      if (error.code === '42703' || error.code === 'PGRST204' || /banner/i.test(error.message ?? '')) missing = true
      return out
    }
    for (const row of (data ?? []) as Array<{ id: string; banner: string | null }>) {
      if (isBannerKey(row.banner)) out.set(row.id, row.banner)
    }
  } catch {
    // Offline or not configured: no backgrounds.
  }
  return out
}
