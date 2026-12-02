import type { Difficulty, Game, Mood, Platform, Players, Session } from '../content/types'

// RAWG game search for the admin panel. The key is the admin's own and stays
// in their browser; RAWG's free plan allows 20,000 requests a month.

export interface RawgGame {
  id: number
  slug: string
  name: string
  year?: number
  image?: string
  genres: string[]
  platforms: Platform[]
  metacritic?: number
  /** Genre and tag slugs, used to guess moods, players, session and difficulty. */
  traits: string[]
  /** Average hours played, as reported by RAWG. */
  playtime?: number
}

const PLATFORM_MAP: Record<string, Platform> = {
  pc: 'pc',
  mac: 'pc',
  linux: 'pc',
  playstation: 'playstation',
  xbox: 'xbox',
  nintendo: 'switch',
  ios: 'mobile',
  android: 'mobile'
}

interface RawgResult {
  id: number
  slug: string
  name: string
  released: string | null
  background_image: string | null
  genres?: Array<{ name: string; slug: string }>
  tags?: Array<{ slug: string; language?: string }>
  parent_platforms?: Array<{ platform: { slug: string } }>
  metacritic: number | null
  playtime?: number
}

function rawgUrl(path: string, key: string, params: Record<string, string> = {}): string {
  const url = new URL(`https://api.rawg.io/api${path}`)
  url.searchParams.set('key', key)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  return url.toString()
}

function toGame(r: RawgResult): RawgGame {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    year: r.released ? Number(r.released.slice(0, 4)) : undefined,
    image: r.background_image ?? undefined,
    genres: (r.genres ?? []).map((g) => g.name).slice(0, 3),
    platforms: [...new Set((r.parent_platforms ?? []).map((p) => PLATFORM_MAP[p.platform.slug]).filter(Boolean))],
    metacritic: r.metacritic ?? undefined,
    traits: [
      ...(r.genres ?? []).map((g) => g.slug),
      ...(r.tags ?? []).filter((tag) => !tag.language || tag.language === 'eng').map((tag) => tag.slug)
    ],
    playtime: r.playtime || undefined
  }
}

export async function searchRawg(key: string, query: string, size = 6): Promise<RawgGame[]> {
  const res = await fetch(rawgUrl('/games', key, { search: query, page_size: String(size), search_precise: 'true' }))
  if (!res.ok) throw new Error(`RAWG ${res.status}`)
  const data = (await res.json()) as { results?: RawgResult[] }
  return (data.results ?? []).map(toGame)
}

/** The first sentences of RAWG's description, as a starting point for "why we recommend it". */
export async function rawgBlurb(key: string, id: number): Promise<string> {
  const res = await fetch(rawgUrl(`/games/${id}`, key))
  if (!res.ok) return ''
  const data = (await res.json()) as { description_raw?: string }
  const text = (data.description_raw ?? '').replace(/\s+/g, ' ').trim()
  let out = ''
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    if (out && (out + ' ' + sentence).length > 220) break
    out = out ? `${out} ${sentence}` : sentence
    if (out.length > 120) break
  }
  return out.length > 260 ? `${out.slice(0, 257).trimEnd()}…` : out
}

/** The Steam app id in a store link such as https://store.steampowered.com/app/1145360/Hades/. */
export function steamAppIdFromUrl(url: string | null | undefined): number | undefined {
  const m = url?.match(/store\.steampowered\.com\/app\/(\d+)/i)
  return m ? Number(m[1]) : undefined
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * The game's Steam app id from RAWG's store list (GET /games/{id}/stores),
 * or null when it is not sold on Steam. Steam is store_id 1; the link itself is
 * what gets parsed, so a store with another id can never match by accident.
 * Throws when RAWG fails.
 */
export async function rawgSteamAppId(key: string, idOrSlug: number | string, retryMs = 1500): Promise<number | null> {
  let res = await fetch(rawgUrl(`/games/${encodeURIComponent(String(idOrSlug))}/stores`, key))
  // One patient retry for rate limiting; a second 429 counts as a failure.
  if (res.status === 429) {
    await sleep(retryMs)
    res = await fetch(rawgUrl(`/games/${encodeURIComponent(String(idOrSlug))}/stores`, key))
  }
  if (!res.ok) throw new Error(`RAWG ${res.status}`)
  const data = (await res.json()) as { results?: Array<{ store_id?: number; url?: string }> }
  const stores = data.results ?? []
  for (const s of stores) {
    const id = steamAppIdFromUrl(s.url)
    if (id) return id
  }
  return null
}

export interface SteamBackfill {
  games: Game[]
  filled: number
  notOnSteam: number
  failed: number
  /** Games with no RAWG slug: left alone on purpose. */
  skipped: number
}

/**
 * Looks up the Steam id of every game that has a RAWG slug but no steamAppId.
 * Works a few at a time with a pause after each request, never touches a
 * steamAppId or image that is already there, and returns the new list for
 * one save at the end.
 */
export async function backfillSteamIds(
  key: string,
  games: Game[],
  opts: { concurrency?: number; delayMs?: number; retryMs?: number; onProgress?: (done: number, total: number) => void } = {}
): Promise<SteamBackfill> {
  const { concurrency = 4, delayMs = 250, retryMs = 1500, onProgress } = opts
  const out = games.map((g) => ({ ...g }))
  const todo = out.filter((g) => !g.steamAppId)
  const queue = todo.filter((g) => g.rawgSlug)
  const result: SteamBackfill = { games: out, filled: 0, notOnSteam: 0, failed: 0, skipped: todo.length - queue.length }

  let next = 0
  let done = 0
  const worker = async () => {
    while (next < queue.length) {
      const game = queue[next++]
      try {
        const id = await rawgSteamAppId(key, game.rawgSlug!, retryMs)
        if (id) {
          game.steamAppId = id
          result.filled++
        } else {
          result.notOnSteam++
        }
      } catch {
        result.failed++
      }
      onProgress?.(++done, queue.length)
      if (next < queue.length) await sleep(delayMs)
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker))
  return result
}

/** A cheap request to check that a key works. */
export async function testRawgKey(key: string): Promise<boolean> {
  const res = await fetch(rawgUrl('/genres', key, { page_size: '1' }))
  return res.ok
}

// ---------- Guessing the wizard fields from RAWG genres and tags ----------

const SOCIAL = [
  'multiplayer',
  'co-op',
  'online-co-op',
  'local-co-op',
  'online-multiplayer',
  'local-multiplayer',
  'split-screen',
  'pvp',
  'online-pvp',
  'mmo',
  'massively-multiplayer',
  'party',
  'cooperative'
]

// Most specific first: when there are more than three, the specific ones win.
const MOOD_SIGNS: Array<[Mood, string[]]> = [
  ['horror', ['horror', 'survival-horror', 'psychological-horror', 'zombies', 'gore']],
  ['social', SOCIAL],
  ['brain', ['puzzle', 'strategy', 'turn-based', 'turn-based-strategy', 'tactical', 'logic', 'card', 'board-games', 'deckbuilding', 'management']],
  ['chill', ['relaxing', 'casual', 'cozy', 'cute', 'family', 'family-friendly', 'farming', 'farming-sim', 'life-sim', 'wholesome']],
  ['story', ['story-rich', 'choices-matter', 'multiple-endings', 'visual-novel', 'narration', 'great-story', 'interactive-fiction', 'rpg']],
  ['explore', ['open-world', 'exploration', 'sandbox', 'metroidvania', 'atmospheric', 'adventure', 'survival']],
  ['action', ['action', 'shooter', 'fighting', 'fps', 'hack-and-slash', 'fast-paced', 'platformer', 'racing', 'sports', 'beat-em-up']]
]

/** Moods, players, session and difficulty guessed from genres, tags and playtime. Always check them. */
export function guessFields(r: RawgGame): Pick<Game, 'moods' | 'players' | 'session' | 'difficulty'> {
  const traits = new Set(r.traits)
  const has = (list: string[]) => list.some((x) => traits.has(x))

  const moods = MOOD_SIGNS.filter(([, signs]) => has(signs))
    .map(([mood]) => mood)
    .slice(0, 3)

  const multi = has(SOCIAL)
  const single = traits.has('singleplayer') || !multi
  const players: Players = multi && single ? 'both' : multi ? 'group' : 'solo'

  let session: Session = 'medium'
  if (has(['roguelike', 'roguelite', 'arcade', 'puzzle', 'party', 'card', 'racing', 'sports', 'fighting', 'short']) || (r.playtime !== undefined && r.playtime <= 5)) {
    session = 'short'
  } else if (has(['open-world', 'rpg', 'mmo', 'massively-multiplayer', '4x', 'grand-strategy', 'jrpg']) || (r.playtime ?? 0) >= 40) {
    session = 'long'
  }

  let difficulty: Difficulty = 2
  if (has(['difficult', 'souls-like', 'soulslike', 'hard', 'bullet-hell', 'permadeath'])) difficulty = 3
  else if (has(['relaxing', 'casual', 'cozy', 'family-friendly', 'family', 'cute', 'easy', 'wholesome'])) difficulty = 1

  return { moods: moods.length ? moods : ['explore'], players, session, difficulty }
}

const normalize = (s: string) =>
  s
    .toLocaleLowerCase('en')
    .replace(/[™®©]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** The search result that best matches what was typed: exact name first, then the top result. */
export function bestMatch(query: string, results: RawgGame[]): RawgGame | undefined {
  const q = normalize(query)
  return results.find((r) => normalize(r.name) === q) ?? results.find((r) => normalize(r.name).startsWith(q)) ?? results[0]
}

// ---------- Lines pasted into "Add many" ----------

export interface ListLine {
  raw: string
  query: string
  steamAppId?: number
  why?: string
}

/**
 * One game per line. A line can be a name, or a Steam store link
 * (https://store.steampowered.com/app/1145360/Hades/), optionally followed by
 * "| why we recommend it". Spreadsheet rows paste fine: only the first column counts.
 */
export function parseGameList(text: string): ListLine[] {
  const seen = new Set<string>()
  const out: ListLine[] = []
  for (const rawLine of text.split(/\r?\n/)) {
    const raw = rawLine.split('\t')[0].trim()
    if (!raw || raw.startsWith('#')) continue
    const [head, ...rest] = raw.split('|')
    const why = rest.join('|').trim() || undefined
    let query = head.trim()
    let steamAppId: number | undefined
    const steam = query.match(/store\.steampowered\.com\/app\/(\d+)(?:\/([^/?#\s]+))?/i)
    if (steam) {
      steamAppId = Number(steam[1])
      query = steam[2] ? decodeURIComponent(steam[2]).replace(/_/g, ' ').trim() : ''
    }
    // Strip list markers people paste: "1.", "-", "•".
    query = query.replace(/^\s*(?:\d+[.)]|[-*•])\s+/, '').trim()
    const key = query.toLocaleLowerCase() || `steam:${steamAppId}`
    if ((!query && !steamAppId) || seen.has(key)) continue
    seen.add(key)
    out.push({ raw, query, steamAppId, why })
  }
  return out
}
