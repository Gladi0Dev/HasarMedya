import { contentMode } from '../../content/store'
import { local } from '../../lib/storage'
import { supabase } from '../backend/supabase'
import { type EvaEventRow, type EvaVote, redactQuestion } from './analyticsCore'
import type { Reply } from './brain'

export { redactQuestion } from './analyticsCore'
export type { EvaEventRow, EvaVote } from './analyticsCore'

// E.V.A's event log: one row per answered question, plus 👍/👎 and clicks on
// "Write to the crew". It exists to find what the FAQ is missing.
//
// - live:   rows go to the `eva_events` table (supabase/schema.sql); admins and
//           moderators read them, rows older than 90 days are deleted.
// - local:  `npm run dev` without Supabase. The last 500 rows stay in this
//           browser's localStorage, so the admin page on this computer shows them.
// - static: nothing is logged.
//
// Logging never gets in the chat's way: it is fire-and-forget, errors are
// swallowed, and a slow server is given up on after a few seconds. The
// question text is stored only after personal data has been replaced.

const TABLE = 'eva_events'
const LOCAL_KEY = 'eva:events'
const LOCAL_CAP = 500
const SEND_TIMEOUT_MS = 4000
const PAGE = 1000
const MAX_PAGES = 10

/** Whether anything is recorded at all (and so whether the visitor is told about it). */
export const analyticsMode: 'live' | 'local' | 'off' = contentMode === 'static' ? 'off' : contentMode

/** An id for one answer; feedback and clicks point back to it. */
export function newEventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  // Plain-HTTP pages have no randomUUID; the table only needs something uuid-shaped and unique.
  const hex = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16))
  hex[12] = '4'
  hex[16] = '89ab'[Math.floor(Math.random() * 4)]
  const s = hex.join('')
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`
}

// Rows already sent from this page, so a double click can't log twice.
const sent = new Set<string>()

function send(row: EvaEventRow): void {
  if (analyticsMode === 'off') return
  const once = `${row.kind}:${row.ref}`
  if (sent.has(once)) return
  sent.add(once)

  if (analyticsMode === 'local') {
    local.set(LOCAL_KEY, [...local.get<EvaEventRow[]>(LOCAL_KEY, []), row].slice(-LOCAL_CAP))
    return
  }

  // The server stamps the time itself, so `at` is not sent.
  const { at: _at, ...body } = row
  void (async () => {
    try {
      const { error } = await supabase().from(TABLE).insert(body).retry(false).abortSignal(AbortSignal.timeout(SEND_TIMEOUT_MS))
      if (error) console.debug('E.V.A analytics', error.message)
    } catch {
      // Offline, blocked or slow: the question was answered, that is what counts.
    }
  })()
}

export interface AnswerLog {
  id: string
  question: string
  locale: string
  /** 'ai' = asked while the remote AI was on; if `reply.source` is not 'ai', the AI failed and the quick answer was shown. */
  mode: 'quick' | 'model' | 'ai'
  /** Whether the meaning search was loaded when the question was asked. */
  smart: boolean
  reply: Pick<Reply, 'source' | 'entry' | 'intent' | 'handoff'>
  ms: number
}

/** One event for an answered question. */
export function logAnswer(a: AnswerLog): void {
  try {
    const entry = a.reply.entry ?? (a.reply.intent ? `intent:${a.reply.intent}` : null)
    send({
      kind: 'answer',
      ref: a.id,
      at: new Date().toISOString(),
      locale: a.locale === 'tr' ? 'tr' : 'en',
      mode: a.mode,
      source: a.reply.source,
      smart: a.smart,
      entry: entry ? entry.slice(0, 80) : null,
      handoff: !!a.reply.handoff,
      ms: Math.max(0, Math.min(600_000, Math.round(a.ms))),
      question: redactQuestion(a.question)
    })
  } catch {
    // Never let logging break an answer.
  }
}

export function logFeedback(ref: string, vote: EvaVote): void {
  send({ kind: 'feedback', ref, at: new Date().toISOString(), vote })
}

/** The visitor clicked "Write to the crew". */
export function logHandoff(ref: string): void {
  send({ kind: 'handoff', ref, at: new Date().toISOString() })
}

export interface LoadedEvents {
  rows: EvaEventRow[]
  /** True when there were more rows than could be fetched; the numbers are then a lower bound. */
  truncated: boolean
}

/** The events of the last `days` days, for the admin statistics. Throws when the server can't be read. */
export async function loadEvents(days: number): Promise<LoadedEvents> {
  if (analyticsMode === 'off') return { rows: [], truncated: false }
  if (analyticsMode === 'local') return { rows: local.get<EvaEventRow[]>(LOCAL_KEY, []), truncated: false }

  const since = new Date(Date.now() - days * 24 * 3600 * 1000).toISOString()
  const rows: EvaEventRow[] = []
  // Supabase returns at most 1000 rows per request, so read in pages.
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await supabase()
      .from(TABLE)
      .select('kind,ref,at,locale,mode,source,smart,entry,handoff,ms,question,vote')
      .gte('at', since)
      .order('at', { ascending: false })
      .range(page * PAGE, page * PAGE + PAGE - 1)
    if (error) throw new Error(error.message)
    // Columns that don't apply to a row come back as null.
    for (const r of data as Array<Record<string, unknown>>) {
      rows.push(Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null)) as unknown as EvaEventRow)
    }
    if (data.length < PAGE) return { rows, truncated: false }
  }
  return { rows, truncated: true }
}
