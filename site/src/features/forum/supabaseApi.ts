import { completeSignIn } from '../backend/events'
import { startEmailSignIn, startOAuthSignIn, takeReturnRoute } from '../backend/auth'
import { supabase } from '../backend/supabase'
import { fetchBanners } from './banners'
import type { ForumApi } from './api'
import { LIMITS } from './limits'
import { checkUsername } from './username'
import {
  type AuditEntry,
  type Category,
  FORMER_MEMBER,
  ForumError,
  type ForumErrorCode,
  type Post,
  type Profile,
  type ReportGroup,
  type Role,
  type SignInProvider,
  type Thread,
  type WithAuthor
} from './types'

// The live forum on Supabase. Who may do what is enforced by Row Level
// Security in the database (supabase/schema.sql); the checks here only give
// faster, friendlier messages.

// ---------- Rows as they come from PostgREST ----------

interface ProfileRow {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  role: Role
  specialties: string[] | null
}

interface ThreadRow {
  id: string
  category: string
  title: string
  author_id: string | null
  created_at: string
  last_activity_at: string
  reply_count: number
  pinned: boolean
  hidden: boolean
  author?: ProfileRow | null
}

interface PostRow {
  id: string
  thread_id: string
  author_id: string | null
  body: string
  created_at: string
  hidden: boolean
  author?: ProfileRow | null
}

interface CategoryRow {
  slug: string
  name: string
  name_tr: string | null
  description: string
  description_tr: string | null
  order: number
  thread_count?: number
  last_activity_at?: string | null
}

// discord_id is deliberately not requested: no screen needs it, and a member's
// Discord identifier should not travel to every visitor (see
// supabase/profiles-hide-discord-id.sql).
const PROFILE = 'id,username,display_name,avatar_url,role,specialties'
const THREAD = `id,category,title,author_id,created_at,last_activity_at,reply_count,pinned,hidden`
const POST = `id,thread_id,author_id,body,created_at,hidden`

const toProfile = (r: ProfileRow | null | undefined): Profile =>
  r
    ? {
        id: r.id,
        username: r.username,
        displayName: r.display_name ?? undefined,
        avatarUrl: r.avatar_url ?? undefined,
        role: r.role,
        specialties: r.specialties ?? []
      }
    : FORMER_MEMBER

const toThread = (r: ThreadRow): Thread => ({
  id: r.id,
  category: r.category,
  title: r.title,
  authorId: r.author_id,
  createdAt: r.created_at,
  lastActivityAt: r.last_activity_at,
  replyCount: r.reply_count,
  pinned: r.pinned,
  hidden: r.hidden
})

const toPost = (r: PostRow): Post => ({
  id: r.id,
  threadId: r.thread_id,
  authorId: r.author_id,
  body: r.body,
  createdAt: r.created_at,
  hidden: r.hidden
})

const toCategory = (r: CategoryRow): Category => ({
  slug: r.slug,
  name: { en: r.name, tr: r.name_tr ?? undefined },
  description: { en: r.description, tr: r.description_tr ?? undefined },
  order: r.order
})

// ---------- Errors ----------

type PgError = { code?: string; message?: string } | null

/** Turns a Supabase error into a ForumError the screens can translate. */
function toForumError(error: PgError, onWrite = false): ForumError {
  const message = error?.message ?? ''
  let code: ForumErrorCode = 'failed'
  if (message.includes('last-admin')) code = 'last-admin'
  // Row Level Security said no. For a signed-in member's insert that means a spam brake.
  else if (error?.code === '42501') code = onWrite ? 'rate-limited' : 'forbidden'
  else if (error?.code === 'PGRST301' || error?.code === 'PGRST303') code = 'auth-required'
  else if (/fetch|network|load failed/i.test(message)) code = 'network'
  return new ForumError(code)
}

function check(error: PgError, onWrite = false): void {
  if (error) throw toForumError(error, onWrite)
}

function checkLength(value: string, min: number, max: number, short: ForumErrorCode, long: ForumErrorCode) {
  const len = value.trim().length
  if (len < min) throw new ForumError(short, min)
  if (len > max) throw new ForumError(long, max)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// ---------- Session ----------

let me: Profile | null = null
let isReady = false
let started = false
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((fn) => fn())
}

async function loadProfile(userId: string | null, provider?: SignInProvider): Promise<void> {
  if (!userId) {
    me = null
  } else {
    const { data, error } = await supabase().from('profiles').select(PROFILE).eq('id', userId).maybeSingle()
    // On a network error keep what we had rather than signing the member out.
    if (!error) me = data ? { ...toProfile(data as ProfileRow), provider } : null
    // Separate, failure-tolerant query: see banners.ts.
    if (me) {
      const banner = (await fetchBanners([me.id])).get(me.id)
      if (banner) me = { ...me, banner }
    }
  }
  isReady = true
  emit()

  // Back from Discord: return to the page the sign-in started on.
  if (me) {
    const route = takeReturnRoute()
    if (route !== null) completeSignIn(me, route)
  }
}

function toProvider(value: unknown): SignInProvider | undefined {
  return value === 'discord' || value === 'google' || value === 'email' ? value : undefined
}

/** Starts listening to Supabase Auth. Lazy, so the client is created after main.tsx has read the URL. */
function start() {
  if (started) return
  started = true
  supabase().auth.onAuthStateChange((_event, session) => {
    const userId = session?.user.id ?? null
    // The provider is already in the session (no extra request).
    const provider = toProvider(session?.user.app_metadata?.provider)
    // Supabase holds a lock while this callback runs; query the database afterwards.
    window.setTimeout(() => void loadProfile(userId, provider), 0)
  })
}

function requireSession(): Profile {
  if (!me) throw new ForumError('auth-required')
  return me
}

// ---------- API ----------

export const supabaseForumApi: ForumApi = {
  mode: 'live',
  signIn: 'discord',

  async categories() {
    const { data, error } = await supabase().from('category_overview').select('*').order('order')
    check(error)
    return (data as CategoryRow[]).map((r) => ({
      ...toCategory(r),
      threadCount: r.thread_count ?? 0,
      lastActivityAt: r.last_activity_at ?? undefined
    }))
  },

  async category(slug) {
    const { data, error } = await supabase().from('categories').select('*').eq('slug', slug).maybeSingle()
    check(error)
    return data ? toCategory(data as CategoryRow) : null
  },

  async threads(category, limit) {
    let q = supabase().from('threads').select(`${THREAD},author:profiles(${PROFILE})`)
    if (category) q = q.eq('category', category).order('pinned', { ascending: false })
    q = q.order('last_activity_at', { ascending: false })
    if (limit) q = q.limit(limit)
    const { data, error } = await q
    check(error)
    return (data as unknown as ThreadRow[]).map((r) => ({
      ...toThread(r),
      author: toProfile(r.author)
    }))
  },

  async thread(id) {
    if (!UUID.test(id)) return null
    const sb = supabase()
    const [threadRes, postsRes] = await Promise.all([
      sb.from('threads').select(THREAD).eq('id', id).maybeSingle(),
      sb.from('posts').select(`${POST},author:profiles(${PROFILE})`).eq('thread_id', id).order('created_at')
    ])
    check(threadRes.error)
    check(postsRes.error)
    if (!threadRes.data) return null
    const posts: Array<WithAuthor<Post>> = (postsRes.data as unknown as PostRow[]).map((r) => ({
      ...toPost(r),
      author: toProfile(r.author)
    }))
    return { thread: toThread(threadRes.data as ThreadRow), posts }
  },

  async threadCount() {
    const { count, error } = await supabase().from('threads').select('id', { count: 'exact', head: true })
    check(error)
    return count ?? 0
  },

  async createThread({ category, title, body }) {
    requireSession()
    if (!category) throw new ForumError('category-required')
    checkLength(title, LIMITS.titleMin, LIMITS.titleMax, 'title-short', 'title-long')
    checkLength(body, LIMITS.bodyMin, LIMITS.bodyMax, 'body-short', 'body-long')
    // One database call creates the thread and its first post together.
    const { data, error } = await supabase().rpc('create_thread', {
      p_category: category,
      p_title: title.trim(),
      p_body: body.trim()
    })
    check(error, true)
    emit()
    return toThread(data as ThreadRow)
  },

  async reply(threadId, body) {
    const author = requireSession()
    checkLength(body, LIMITS.bodyMin, LIMITS.bodyMax, 'body-short', 'body-long')
    const { data, error } = await supabase()
      .from('posts')
      .insert({ thread_id: threadId, author_id: author.id, body: body.trim() })
      .select(POST)
      .single()
    check(error, true)
    emit()
    return toPost(data as PostRow)
  },

  async report(postId, reason) {
    const reporter = requireSession()
    const { error } = await supabase().from('reports').insert({ post_id: postId, reporter_id: reporter.id, reason })
    // 23505: this member already reported this post. Nothing more to do.
    if (error && error.code !== '23505') throw toForumError(error, true)
  },

  async stats(profileId) {
    const sb = supabase()
    const [threads, posts] = await Promise.all([
      sb.from('threads').select('id', { count: 'exact', head: true }).eq('author_id', profileId),
      sb.from('posts').select('id', { count: 'exact', head: true }).eq('author_id', profileId)
    ])
    const t = threads.count ?? 0
    return { threads: t, replies: Math.max((posts.count ?? 0) - t, 0) }
  },

  async setThreadFlags(threadId, flags) {
    const { data, error } = await supabase().from('threads').update(flags).eq('id', threadId).select('id')
    check(error)
    if (!data?.length) throw new ForumError('forbidden')
    emit()
  },

  async setPostHidden(postId, hidden) {
    const { data, error } = await supabase().from('posts').update({ hidden }).eq('id', postId).select('id')
    check(error)
    if (!data?.length) throw new ForumError('forbidden')
    emit()
  },

  async openReports() {
    const { data, error } = await supabase()
      .from('reports')
      .select(
        `reason,created_at,post_id,post:posts(id,body,hidden,thread_id,author:profiles(${PROFILE}),thread:threads(id,title))`
      )
      .eq('status', 'open')
      .order('created_at')
    check(error)

    type Row = {
      reason: string
      created_at: string
      post_id: string
      post: (PostRow & { thread: { id: string; title: string } | null }) | null
    }
    const groups = new Map<string, ReportGroup>()
    for (const r of data as unknown as Row[]) {
      if (!r.post) continue
      let g = groups.get(r.post_id)
      if (!g) {
        g = {
          postId: r.post.id,
          threadId: r.post.thread_id,
          threadTitle: r.post.thread?.title ?? '',
          body: r.post.body,
          author: toProfile(r.post.author),
          hidden: r.post.hidden,
          reasons: [],
          firstReportedAt: r.created_at
        }
        groups.set(r.post_id, g)
      }
      g.reasons.push(r.reason)
    }
    return [...groups.values()]
  },

  async resolveReports(postId, hide) {
    const { error } = await supabase().rpc('resolve_reports', {
      p_post: postId,
      p_hide: hide
    })
    check(error)
    emit()
  },

  async auditLog(limit = 100) {
    const { data, error } = await supabase()
      .from('audit_log')
      .select(`id,at,action,target,detail,actor:profiles(${PROFILE})`)
      .order('at', { ascending: false })
      .limit(limit)
    check(error)
    type Row = {
      id: number
      at: string
      action: string
      target: string | null
      detail: Record<string, unknown> | null
      actor: ProfileRow | null
    }
    return (data as unknown as Row[]).map((r): AuditEntry => ({
      id: String(r.id),
      at: r.at,
      actor: r.actor ? toProfile(r.actor) : null,
      action: r.action,
      target: r.target ?? '',
      detail: r.detail ?? {}
    }))
  },

  async members(query) {
    let q = supabase().from('profiles').select(PROFILE).order('username').limit(200)
    // Characters that mean something in PostgREST filters are dropped from the search.
    const term = (query ?? '').replace(/[,()*%\\]/g, ' ').trim()
    if (term) q = q.or(`username.ilike.*${term}*,display_name.ilike.*${term}*`)
    const { data, error } = await q
    check(error)
    return (data as ProfileRow[]).map(toProfile)
  },

  async setRole(profileId, role) {
    const { data, error } = await supabase().from('profiles').update({ role }).eq('id', profileId).select('id')
    check(error)
    if (!data?.length) throw new ForumError('forbidden')
    if (me?.id === profileId) me = { ...me, role }
    emit()
  },

  async setBanner(key) {
    const mine = requireSession()
    if (mine.role === 'member') throw new ForumError('forbidden')
    const { error } = await supabase().rpc('set_banner', { p_key: key })
    // A missing function or column (banners.sql not run yet) is a plain failure.
    if (error) {
      if (error.code === '42501') throw new ForumError('forbidden')
      throw /fetch|network|load failed/i.test(error.message ?? '')
        ? new ForumError('network')
        : new ForumError('failed')
    }
    me = key === null ? { ...mine, banner: undefined } : { ...mine, banner: key }
    emit()
  },

  async renameMe(username) {
    const mine = requireSession()
    const name = checkUsername(username)
    if (name === mine.username) return
    const { data, error } = await supabase().from('profiles').update({ username: name }).eq('id', mine.id).select('id')
    if (error) {
      if (error.code === '23505') throw new ForumError('name-taken')
      if (error.code === '23514') throw new ForumError('name-chars')
      throw toForumError(error, true)
    }
    if (!data?.length) throw new ForumError('forbidden')
    me = { ...mine, username: name }
    emit()
  },

  session() {
    return me
  },

  ready() {
    return isReady
  },

  async signInWithCallsign() {
    // The live forum signs in with Discord only.
    throw new ForumError('failed')
  },

  async signInWithDiscord(returnTo) {
    try {
      await startOAuthSignIn('discord', returnTo)
    } catch {
      throw new ForumError('network')
    }
  },

  async signInWithGoogle(returnTo) {
    await startOAuthSignIn('google', returnTo)
  },

  async signInWithEmail(email, returnTo) {
    // Rejects with an AuthError (invalid e-mail, provider off, rate limit, network).
    await startEmailSignIn(email, returnTo)
  },

  async signOut() {
    await supabase().auth.signOut()
  },

  async deleteAccount() {
    requireSession()
    const { error } = await supabase().rpc('delete_my_account')
    check(error)
    // The account is gone on the server; clear this browser's session.
    await supabase().auth.signOut({ scope: 'local' })
    me = null
    emit()
  },

  subscribe(fn) {
    start()
    listeners.add(fn)
    return () => listeners.delete(fn)
  }
}
