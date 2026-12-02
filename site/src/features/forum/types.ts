// Forum data model. Matches the tables in supabase/schema.sql, so the demo
// (localApi) and the live forum (supabaseApi) hand the screens the same shapes.

import type { Text } from '../../content/types'

export type SignInProvider = 'discord' | 'google' | 'email' | 'callsign'

export type Role = 'member' | 'instructor' | 'moderator' | 'admin'
export const ROLES: Role[] = ['member', 'instructor', 'moderator', 'admin']

export interface Profile {
  id: string
  username: string
  displayName?: string
  avatarUrl?: string
  discordId?: string
  /** How the member signed in, when known (live: from the Auth session; demo: callsign). */
  provider?: SignInProvider
  role: Role
  specialties: string[]
  /** Ready-made background key (config/banners.ts); only instructors and up can set one. */
  banner?: string
}

/** Stands in for the author of posts whose account was deleted. */
export const FORMER_MEMBER: Profile = {
  id: 'former-member',
  username: 'former-member',
  role: 'member',
  specialties: []
}

export const isModerator = (p: Profile | null | undefined) => p?.role === 'moderator' || p?.role === 'admin'
/** Instructors, moderators and admins may pick a profile background. */
export const canSetBanner = (p: Profile | null | undefined) =>
  p?.role === 'instructor' || p?.role === 'moderator' || p?.role === 'admin'
export const isAdmin = (p: Profile | null | undefined) => p?.role === 'admin'

export interface Category {
  slug: string
  name: Text
  description: Text
  order: number
}

export interface Thread {
  id: string
  category: string
  title: string
  /** null once the author has deleted their account. */
  authorId: string | null
  createdAt: string
  lastActivityAt: string
  replyCount: number
  pinned?: boolean
  /** Hidden by a moderator; only moderators still see it. */
  hidden?: boolean
}

export interface Post {
  id: string
  threadId: string
  authorId: string | null
  body: string
  createdAt: string
  hidden?: boolean
}

export type WithAuthor<T> = T & { author: Profile }

export interface ThreadDetail {
  thread: Thread
  posts: Array<WithAuthor<Post>>
}

export interface CategorySummary extends Category {
  threadCount: number
  lastActivityAt?: string
}

/** Open reports about one post, grouped for the moderation queue. */
export interface ReportGroup {
  postId: string
  threadId: string
  threadTitle: string
  body: string
  author: Profile
  hidden: boolean
  reasons: string[]
  firstReportedAt: string
}

export interface AuditEntry {
  id: string
  at: string
  actor: Profile | null
  action: string
  target: string
  detail: Record<string, unknown>
}

export type ForumErrorCode =
  | 'auth-required'
  | 'category-required'
  | 'title-short'
  | 'title-long'
  | 'body-short'
  | 'body-long'
  | 'name-short'
  | 'name-long'
  | 'name-chars'
  | 'name-taken'
  | 'thread-missing'
  | 'rate-limited'
  | 'forbidden'
  | 'last-admin'
  | 'network'
  | 'failed'

/** Errors carry a code (and a limit where relevant) so the UI can translate them. */
export class ForumError extends Error {
  constructor(
    public code: ForumErrorCode,
    public limit?: number
  ) {
    super(code)
  }
}
