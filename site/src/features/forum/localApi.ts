import { isBannerKey } from '../../config/banners'
import { local } from '../../lib/storage'
import type { ForumApi } from './api'
import { LIMITS } from './limits'
import { CATEGORIES, SEED_PROFILES, buildSeed } from './seed'
import { checkUsername } from './username'
import {
  type AuditEntry,
  FORMER_MEMBER,
  ForumError,
  type Post,
  type Profile,
  type ReportGroup,
  type Thread,
  canSetBanner,
  isModerator
} from './types'

// Demo data layer: everything lives in this browser's localStorage. It behaves
// like the live forum (roles, moderation, reports, log) so every screen can be
// tried without a server. Connecting Supabase switches to supabaseApi.

interface Report {
  id: string
  postId: string
  reason: string
  reporterId: string
  createdAt: string
  status: 'open' | 'closed'
}

interface LogRow {
  id: string
  at: string
  actorId: string | null
  action: string
  target: string
  detail: Record<string, unknown>
}

interface Store {
  version: 3
  profiles: Profile[]
  threads: Thread[]
  posts: Post[]
  reports: Report[]
  log: LogRow[]
}

const KEY = 'forum'
const SESSION_KEY = 'forum-session'

function freshStore(): Store {
  const { threads, posts } = buildSeed()
  return {
    version: 3,
    profiles: [...SEED_PROFILES],
    threads,
    posts,
    reports: [],
    log: []
  }
}

function loadStore(): Store {
  const saved = local.get<(Omit<Store, 'version' | 'log'> & { version: number; log?: LogRow[] }) | null>(KEY, null)
  if (!saved || (saved.version !== 2 && saved.version !== 3)) return freshStore()
  // Version 2 had no log and no report status.
  const reports = saved.reports.map((r, i) => ({
    ...r,
    id: r.id ?? `r-${i}`,
    status: r.status ?? 'open'
  }))
  return { ...saved, version: 3, reports, log: saved.log ?? [] }
}

let store: Store = loadStore()
let sessionId: string | null = local.get<string | null>(SESSION_KEY, null)
// Snapshot object for useSyncExternalStore: must stay the same reference until something changes.
let sessionSnapshot: Profile | null = snapshotOf(sessionId)
const listeners = new Set<() => void>()

function findProfile(id: string | null): Profile | null {
  return id ? (store.profiles.find((p) => p.id === id) ?? null) : null
}

/** The demo only has callsigns, so that is always how a session signed in. */
function snapshotOf(id: string | null): Profile | null {
  const p = findProfile(id)
  return p ? { ...p, provider: 'callsign' } : null
}

function save() {
  local.set(KEY, store)
}

function emit() {
  sessionSnapshot = snapshotOf(sessionId)
  listeners.forEach((fn) => fn())
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

function author(id: string | null): Profile {
  return findProfile(id) ?? FORMER_MEMBER
}

function requireSession(): Profile {
  const me = findProfile(sessionId)
  if (!me) throw new ForumError('auth-required')
  return me
}

// The demo runs entirely in your own browser, so there is nothing to protect:
// the admin panel may moderate without a moderator account. The live forum
// enforces roles in the database (supabase/schema.sql).
function requireModerator(): void {}
function requireAdmin(): void {}

function checkLength(value: string, min: number, max: number, short: ForumError['code'], long: ForumError['code']) {
  const len = value.trim().length
  if (len < min) throw new ForumError(short, min)
  if (len > max) throw new ForumError(long, max)
}

function setSession(id: string | null) {
  sessionId = id
  local.set(SESSION_KEY, id)
  emit()
}

function log(action: string, target: string, detail: Record<string, unknown> = {}) {
  store.log.unshift({
    id: uid('l'),
    at: new Date().toISOString(),
    actorId: sessionId,
    action,
    target,
    detail
  })
  store.log = store.log.slice(0, 200)
}

/** Same rule as the live forum: hidden threads and posts exist only for moderators. */
function visible<T extends { hidden?: boolean }>(item: T): boolean {
  return !item.hidden || isModerator(findProfile(sessionId))
}

function refreshThread(threadId: string) {
  const thread = store.threads.find((t) => t.id === threadId)
  if (!thread) return
  const shown = store.posts.filter((p) => p.threadId === threadId && !p.hidden)
  thread.replyCount = Math.max(shown.length - 1, 0)
  thread.lastActivityAt = shown.reduce((latest, p) => (p.createdAt > latest ? p.createdAt : latest), thread.createdAt)
}

const sameName = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase()

export const localForumApi: ForumApi = {
  mode: 'demo',
  signIn: 'callsign',

  async categories() {
    return CATEGORIES.map((c) => {
      const threads = store.threads.filter((t) => t.category === c.slug && visible(t))
      const lastActivityAt = threads.reduce<string | undefined>(
        (latest, t) => (!latest || t.lastActivityAt > latest ? t.lastActivityAt : latest),
        undefined
      )
      return { ...c, threadCount: threads.length, lastActivityAt }
    })
  },

  async category(slug) {
    return CATEGORIES.find((c) => c.slug === slug) ?? null
  },

  async threads(category, limit) {
    const list = store.threads
      .filter((t) => (!category || t.category === category) && visible(t))
      .sort((a, b) => {
        if (category && !!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1
        return b.lastActivityAt.localeCompare(a.lastActivityAt)
      })
      .map((t) => ({ ...t, author: author(t.authorId) }))
    return limit ? list.slice(0, limit) : list
  },

  async thread(id) {
    const thread = store.threads.find((t) => t.id === id)
    if (!thread || !visible(thread)) return null
    const posts = store.posts
      .filter((p) => p.threadId === id && visible(p))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((p) => ({ ...p, author: author(p.authorId) }))
    return { thread: { ...thread }, posts }
  },

  async threadCount() {
    return store.threads.filter(visible).length
  },

  async createThread({ category, title, body }) {
    const me = requireSession()
    if (!CATEGORIES.some((c) => c.slug === category)) throw new ForumError('category-required')
    checkLength(title, LIMITS.titleMin, LIMITS.titleMax, 'title-short', 'title-long')
    checkLength(body, LIMITS.bodyMin, LIMITS.bodyMax, 'body-short', 'body-long')

    const now = new Date().toISOString()
    const thread: Thread = {
      id: uid('t'),
      category,
      title: title.trim(),
      authorId: me.id,
      createdAt: now,
      lastActivityAt: now,
      replyCount: 0
    }
    store.threads.push(thread)
    store.posts.push({
      id: uid('p'),
      threadId: thread.id,
      authorId: me.id,
      body: body.trim(),
      createdAt: now
    })
    save()
    emit()
    return thread
  },

  async reply(threadId, body) {
    const me = requireSession()
    checkLength(body, LIMITS.bodyMin, LIMITS.bodyMax, 'body-short', 'body-long')
    const thread = store.threads.find((t) => t.id === threadId)
    if (!thread || !visible(thread)) throw new ForumError('thread-missing')

    const post: Post = {
      id: uid('p'),
      threadId,
      authorId: me.id,
      body: body.trim(),
      createdAt: new Date().toISOString()
    }
    store.posts.push(post)
    refreshThread(threadId)
    save()
    emit()
    return post
  },

  async report(postId, reason) {
    const me = requireSession()
    if (store.reports.some((r) => r.postId === postId && r.reporterId === me.id)) return
    store.reports.push({
      id: uid('r'),
      postId,
      reason,
      reporterId: me.id,
      createdAt: new Date().toISOString(),
      status: 'open'
    })
    save()
  },

  async stats(profileId) {
    const threads = store.threads.filter((t) => t.authorId === profileId)
    const firstPostIds = new Set(
      threads.map((t) => store.posts.find((p) => p.threadId === t.id && p.authorId === profileId)?.id)
    )
    const replies = store.posts.filter((p) => p.authorId === profileId && !firstPostIds.has(p.id)).length
    return { threads: threads.length, replies }
  },

  async setThreadFlags(threadId, flags) {
    requireModerator()
    const thread = store.threads.find((t) => t.id === threadId)
    if (!thread) throw new ForumError('thread-missing')
    if (flags.pinned !== undefined && flags.pinned !== !!thread.pinned) {
      thread.pinned = flags.pinned
      log(flags.pinned ? 'thread.pin' : 'thread.unpin', thread.title, {
        id: thread.id
      })
    }
    if (flags.hidden !== undefined && flags.hidden !== !!thread.hidden) {
      thread.hidden = flags.hidden
      log(flags.hidden ? 'thread.hide' : 'thread.unhide', thread.title, {
        id: thread.id
      })
    }
    save()
    emit()
  },

  async setPostHidden(postId, hidden) {
    requireModerator()
    const post = store.posts.find((p) => p.id === postId)
    if (!post) return
    if (!!post.hidden !== hidden) {
      post.hidden = hidden
      const thread = store.threads.find((t) => t.id === post.threadId)
      refreshThread(post.threadId)
      log(hidden ? 'post.hide' : 'post.unhide', thread?.title ?? '', {
        post: post.id,
        thread: post.threadId
      })
    }
    save()
    emit()
  },

  async openReports() {
    requireModerator()
    const groups = new Map<string, ReportGroup>()
    for (const r of store.reports) {
      if (r.status !== 'open') continue
      const post = store.posts.find((p) => p.id === r.postId)
      if (!post) continue
      let g = groups.get(r.postId)
      if (!g) {
        g = {
          postId: post.id,
          threadId: post.threadId,
          threadTitle: store.threads.find((t) => t.id === post.threadId)?.title ?? '',
          body: post.body,
          author: author(post.authorId),
          hidden: !!post.hidden,
          reasons: [],
          firstReportedAt: r.createdAt
        }
        groups.set(r.postId, g)
      }
      g.reasons.push(r.reason)
      if (r.createdAt < g.firstReportedAt) g.firstReportedAt = r.createdAt
    }
    return [...groups.values()].sort((a, b) => a.firstReportedAt.localeCompare(b.firstReportedAt))
  },

  async resolveReports(postId, hide) {
    requireModerator()
    if (hide) await localForumApi.setPostHidden(postId, true)
    let closed = 0
    for (const r of store.reports) {
      if (r.postId === postId && r.status === 'open') {
        r.status = 'closed'
        closed++
      }
    }
    const post = store.posts.find((p) => p.id === postId)
    const title = store.threads.find((t) => t.id === post?.threadId)?.title ?? ''
    log('reports.close', title, {
      post: postId,
      reports: closed,
      hidden: hide
    })
    save()
    emit()
  },

  async auditLog(limit = 100): Promise<AuditEntry[]> {
    requireModerator()
    return store.log.slice(0, limit).map((row) => ({
      id: row.id,
      at: row.at,
      actor: findProfile(row.actorId),
      action: row.action,
      target: row.target,
      detail: row.detail
    }))
  },

  async members(query) {
    requireAdmin()
    const q = (query ?? '').trim().toLocaleLowerCase()
    return store.profiles
      .filter(
        (p) => !q || p.username.toLocaleLowerCase().includes(q) || (p.displayName ?? '').toLocaleLowerCase().includes(q)
      )
      .sort((a, b) => a.username.localeCompare(b.username))
  },

  async setRole(profileId, role) {
    requireAdmin()
    const target = findProfile(profileId)
    if (!target || target.role === role) return
    if (target.role === 'admin' && store.profiles.filter((p) => p.role === 'admin').length === 1) {
      throw new ForumError('last-admin')
    }
    log('member.role', target.username, {
      id: target.id,
      from: target.role,
      to: role
    })
    // A new object, not a change in place: the signed-in profile is read through useSyncExternalStore,
    // which only re-renders when the reference changes (e.g. a member approved as instructor in the demo).
    store.profiles = store.profiles.map((p) => (p.id === target.id ? { ...p, role } : p))
    save()
    emit()
  },

  async setBanner(key) {
    const me = requireSession()
    if (!canSetBanner(me)) throw new ForumError('forbidden')
    if (key !== null && !isBannerKey(key)) throw new ForumError('failed')
    // A new object so useSyncExternalStore sees the change.
    store.profiles = store.profiles.map((p) => {
      if (p.id !== me.id) return p
      const { banner: _old, ...rest } = p
      return key === null ? rest : { ...rest, banner: key }
    })
    save()
    emit()
  },

  async renameMe(username) {
    const me = requireSession()
    const name = checkUsername(username)
    if (name === me.username) return
    const taken = [...SEED_PROFILES, ...store.profiles].some((p) => p.id !== me.id && sameName(p.username, name))
    if (taken) throw new ForumError('name-taken')
    store.profiles = store.profiles.map((p) => (p.id === me.id ? { ...p, username: name } : p))
    save()
    emit()
  },

  session() {
    return sessionSnapshot
  },

  ready() {
    return true
  },

  async signInWithCallsign(name) {
    const callsign = name.trim()
    checkLength(callsign, LIMITS.nameMin, LIMITS.nameMax, 'name-short', 'name-long')
    if (!/^[\p{L}\p{N}_.-]+$/u.test(callsign)) throw new ForumError('name-chars')
    if (SEED_PROFILES.some((p) => sameName(p.username, callsign))) throw new ForumError('name-taken')

    let me = store.profiles.find((p) => !p.discordId && sameName(p.username, callsign))
    if (!me) {
      me = {
        id: uid('u'),
        username: callsign,
        role: 'member',
        specialties: []
      }
      store.profiles.push(me)
      save()
    }
    setSession(me.id)
    return me
  },

  async signInWithDiscord() {
    // Discord accounts need the server (Supabase); the demo only has callsigns.
    throw new ForumError('failed')
  },

  async signInWithGoogle() {
    throw new ForumError('failed')
  },

  async signInWithEmail() {
    throw new ForumError('failed')
  },

  async signOut() {
    setSession(null)
  },

  async deleteAccount() {
    const me = requireSession()
    if (me.role === 'admin' && store.profiles.filter((p) => p.role === 'admin').length === 1) {
      throw new ForumError('last-admin')
    }
    // Same as the live forum: the profile goes, posts stay as "former member".
    store.profiles = store.profiles.filter((p) => p.id !== me.id)
    for (const t of store.threads) if (t.authorId === me.id) t.authorId = null
    for (const p of store.posts) if (p.authorId === me.id) p.authorId = null
    store.reports = store.reports.filter((r) => r.reporterId !== me.id)
    for (const row of store.log) if (row.actorId === me.id) row.actorId = null
    save()
    setSession(null)
  },

  subscribe(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  }
}

/** Puts the demo data back to its first state and signs out. */
export function resetDemo() {
  store = freshStore()
  save()
  setSession(null)
}
