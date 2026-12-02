#!/usr/bin/env node
// Game covers and details
// -----------------------
// Works on public/content/games.json, the same file the admin panel edits.
// For every game that has no cover yet:
//   1. With a RAWG key: fills in the cover, year, genres, platforms and score
//      from RAWG. Fields you wrote by hand are never overwritten.
//   2. Without a RAWG key (or when RAWG finds nothing): checks the Steam store
//      covers for games with a steamAppId and saves the first one that loads.
//
// Usage:
//   npm run games                 fill in what's missing
//   npm run games -- --refresh    re-check every game, also those with a cover
//   npm run games -- --offline    only validate the file, no network
//
// RAWG key: https://rawg.io/apidocs → put RAWG_API_KEY=... in .env (never committed).

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FILE = path.join(ROOT, 'public/content/games.json')
const REPORT = path.join(ROOT, 'import-report.md')

const OFFLINE = process.argv.includes('--offline')
const REFRESH = process.argv.includes('--refresh')
const API = 'https://api.rawg.io/api'

const MOODS = ['action', 'story', 'explore', 'chill', 'brain', 'horror', 'social']
const SESSIONS = ['short', 'medium', 'long']
const PLAYERS = ['solo', 'group', 'both']
const PLATFORMS = ['pc', 'playstation', 'xbox', 'switch', 'mobile']
const TURKISH = ['dub', 'subtitles', 'none']

const PLATFORM_MAP = {
  pc: 'pc',
  mac: 'pc',
  linux: 'pc',
  playstation: 'playstation',
  xbox: 'xbox',
  nintendo: 'switch',
  ios: 'mobile',
  android: 'mobile'
}

const steamCovers = (id) => [
  `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg`,
  `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/header.jpg`
]

function loadEnv() {
  const envPath = path.join(ROOT, '.env')
  if (!fs.existsSync(envPath)) return
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

const slug = (s) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function validate(g, i) {
  const p = []
  const where = `#${i + 1} (${g.name ?? 'no name'})`
  if (!g.id) p.push(`${where}: "id" is missing`)
  if (!g.name) p.push(`${where}: "name" is missing`)
  if (!Array.isArray(g.moods) || !g.moods.length) p.push(`${where}: "moods" needs at least one tag`)
  for (const m of g.moods ?? []) if (!MOODS.includes(m)) p.push(`${where}: unknown mood "${m}"`)
  if (![1, 2, 3].includes(g.difficulty)) p.push(`${where}: "difficulty" must be 1, 2 or 3`)
  if (!SESSIONS.includes(g.session)) p.push(`${where}: "session" must be ${SESSIONS.join(' / ')}`)
  if (!PLAYERS.includes(g.players)) p.push(`${where}: "players" must be ${PLAYERS.join(' / ')}`)
  for (const pl of g.platforms ?? []) if (!PLATFORMS.includes(pl)) p.push(`${where}: unknown platform "${pl}"`)
  if (g.turkish && !TURKISH.includes(g.turkish)) p.push(`${where}: "turkish" must be ${TURKISH.join(' / ')}`)
  if (!g.why?.en) p.push(`${where}: "why.en" is missing`)
  return p
}

async function rawg(endpoint, params = {}) {
  const url = new URL(API + endpoint)
  url.searchParams.set('key', process.env.RAWG_API_KEY)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v))
  const res = await fetch(url)
  if (!res.ok) throw new Error(`RAWG ${res.status} ${res.statusText}`)
  return res.json()
}

async function loads(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'follow' })
    return res.ok && (res.headers.get('content-type') ?? '').startsWith('image/')
  } catch {
    return false
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const same = (a, b) => slug(a).replace(/-/g, '') === slug(b).replace(/-/g, '')

async function fromRawg(g, report) {
  let detail
  if (g.rawgSlug) {
    detail = await rawg(`/games/${g.rawgSlug}`)
  } else {
    const search = await rawg('/games', { search: g.name, page_size: 5, search_precise: true })
    const hit = search.results?.[0]
    if (!hit) {
      report.push(`- ❌ **${g.name}**: not found on RAWG. Set "rawgSlug" in the admin panel.`)
      return {}
    }
    detail = await rawg(`/games/${hit.id}`)
    const ok = same(g.name, detail.name)
    report.push(
      `- ${ok ? '✅' : '⚠️'} **${g.name}** → ${detail.name} (${detail.released ?? 'no date'}) — https://rawg.io/games/${detail.slug}` +
        (ok ? '' : '  \n  May be the wrong game. If it is right, nothing to do; if not, set the correct RAWG slug and run again with --refresh.')
    )
  }
  return {
    rawgSlug: detail.slug,
    image: detail.background_image ?? undefined,
    metacritic: detail.metacritic ?? undefined,
    year: detail.released ? Number(detail.released.slice(0, 4)) : undefined,
    genres: (detail.genres ?? []).map((x) => x.name).slice(0, 3),
    platforms: [...new Set((detail.parent_platforms ?? []).map((p) => PLATFORM_MAP[p.platform.slug]).filter(Boolean))]
  }
}

async function main() {
  loadEnv()
  const games = JSON.parse(fs.readFileSync(FILE, 'utf8'))

  const problems = games.flatMap(validate)
  const ids = games.map((g) => g.id)
  for (const id of ids) if (ids.indexOf(id) !== ids.lastIndexOf(id)) problems.push(`duplicate id "${id}"`)
  if (problems.length) {
    console.error('Fix these in games.json:\n' + [...new Set(problems)].map((p) => '  ' + p).join('\n'))
    process.exit(1)
  }
  if (OFFLINE) {
    console.log(`${games.length} games look valid.`)
    return
  }

  const hasRawg = Boolean(process.env.RAWG_API_KEY)
  if (!hasRawg) console.log('No RAWG_API_KEY: only checking Steam covers.')

  const report = []
  let updated = 0
  for (const g of games) {
    if (g.image && !REFRESH) continue
    const before = JSON.stringify(g)

    if (hasRawg) {
      try {
        const r = await fromRawg(g, report)
        // Hand-written fields win; RAWG only fills the gaps (or refreshes the cover).
        if (r.image && (!g.image || REFRESH)) g.image = r.image
        if (!g.year && r.year) g.year = r.year
        if (!g.genres?.length && r.genres?.length) g.genres = r.genres
        if (!g.platforms?.length && r.platforms?.length) g.platforms = r.platforms
        if (!g.rawgSlug && r.rawgSlug) g.rawgSlug = r.rawgSlug
        if (!g.metacritic && r.metacritic) g.metacritic = r.metacritic
        await sleep(250)
      } catch (err) {
        report.push(`- ❌ **${g.name}**: ${err.message}`)
      }
    }

    if ((!g.image || (REFRESH && !hasRawg)) && g.steamAppId) {
      let found
      for (const url of steamCovers(g.steamAppId)) {
        if (await loads(url)) {
          found = url
          break
        }
      }
      if (found) {
        g.image = found
        report.push(`- 🟦 **${g.name}**: Steam cover ${found}`)
      } else {
        report.push(`- ❌ **${g.name}**: no Steam cover loads for app ${g.steamAppId}. Check the Steam App ID.`)
      }
    } else if (!g.image) {
      report.push(`- ⚠️ **${g.name}**: no cover. Add a RAWG key, a Steam App ID or an image URL in the admin panel.`)
    }

    if (JSON.stringify(g) !== before) updated++
  }

  fs.writeFileSync(FILE, JSON.stringify(games, null, 2) + '\n')
  fs.writeFileSync(REPORT, `# Game import report\n\n${new Date().toISOString()}\n\n${report.join('\n') || 'Nothing to do.'}\n`)
  console.log(`${updated} of ${games.length} games updated in public/content/games.json`)
  console.log(`Details: import-report.md`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
