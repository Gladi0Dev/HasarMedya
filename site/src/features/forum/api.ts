import { backendEnabled } from '../backend/config'
import { localForumApi } from './localApi'
import { supabaseForumApi } from './supabaseApi'
import type {
  AuditEntry,
  Category,
  CategorySummary,
  Post,
  Profile,
  ReportGroup,
  Role,
  Thread,
  ThreadDetail,
  WithAuthor
} from './types'

/**
 * The only interface the screens talk to. Two implementations:
 * - supabaseApi: the live forum (Discord accounts, shared data), when Supabase is configured;
 * - localApi: a demo that keeps everything in this browser.
 */
export interface ForumApi {
  readonly mode: 'demo' | 'live'
  /** How people sign in: Discord, Google or e-mail on the live forum, a callsign in the demo. */
  readonly signIn: 'discord' | 'callsign'

  categories(): Promise<CategorySummary[]>
  category(slug: string): Promise<Category | null>
  threads(category?: string, limit?: number): Promise<Array<WithAuthor<Thread>>>
  thread(id: string): Promise<ThreadDetail | null>
  threadCount(): Promise<number>
  createThread(input: { category: string; title: string; body: string }): Promise<Thread>
  reply(threadId: string, body: string): Promise<Post>
  report(postId: string, reason: string): Promise<void>
  stats(profileId: string): Promise<{ threads: number; replies: number }>

  // Moderators and admins
  setThreadFlags(threadId: string, flags: { pinned?: boolean; hidden?: boolean }): Promise<void>
  setPostHidden(postId: string, hidden: boolean): Promise<void>
  openReports(): Promise<ReportGroup[]>
  /** Closes every open report on a post; `hide` also hides the post. */
  resolveReports(postId: string, hide: boolean): Promise<void>
  auditLog(limit?: number): Promise<AuditEntry[]>

  // Admins
  members(query?: string): Promise<Profile[]>
  setRole(profileId: string, role: Role): Promise<void>

  // Instructors, moderators and admins
  /** Sets (or with null clears) the signed-in member's profile background. Members get 'forbidden'. */
  setBanner(key: string | null): Promise<void>

  // Every signed-in member
  /** Changes the signed-in member's username (rules: username.ts). 'name-taken' when someone has it. */
  renameMe(username: string): Promise<void>

  /** The signed-in crew member, or null. Synchronous so the UI can read it while rendering. */
  session(): Profile | null
  /** False until a stored session has been checked, so the UI doesn't flash "sign in". */
  ready(): boolean
  signInWithCallsign(name: string): Promise<Profile>
  /** Leaves the page for Discord and comes back to `returnTo`. */
  signInWithDiscord(returnTo: string): Promise<void>
  /** Leaves the page for Google and comes back to `returnTo`. Live forum only. */
  signInWithGoogle(returnTo: string): Promise<void>
  /** Mails a one-time sign-in link (no password). Live forum only; rejects with an AuthError. */
  signInWithEmail(email: string, returnTo: string): Promise<void>
  signOut(): Promise<void>
  /** Deletes the account. Posts stay, shown as "former member". */
  deleteAccount(): Promise<void>
  /** Notifies when the session or data changes; returns an unsubscribe function. */
  subscribe(fn: () => void): () => void
}

export const forumApi: ForumApi = backendEnabled ? supabaseForumApi : localForumApi

export { LIMITS } from './limits'
