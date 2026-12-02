import { redactPersonalData } from '../forum/pii'
import { fold } from './text'

// The pure half of E.V.A's analytics: what an event looks like, how a question
// is cleaned before it is kept, and how the admin statistics are computed.
// No browser or network code lives here, so it can be tested in Node.

export type EvaEventKind = 'answer' | 'feedback' | 'handoff'
export type EvaVote = 'up' | 'down'

/** One row of the log, the same shape in Supabase (`eva_events`) and in localStorage. */
export interface EvaEventRow {
  kind: EvaEventKind
  /** The answer this row belongs to; an answer row's own id. */
  ref: string
  /** ISO time. */
  at: string
  // Answer rows:
  locale?: string
  mode?: 'quick' | 'model' | 'ai'
  source?: string
  smart?: boolean
  /** Matched entry (`faq:privacy`) or intent (`intent:thanks`). */
  entry?: string | null
  handoff?: boolean
  ms?: number
  /** The question with personal data replaced. */
  question?: string
  // Feedback rows:
  vote?: EvaVote
}

export const MAX_QUESTION = 300
export const RETENTION_DAYS = 90

/** The question as it may be stored: personal data replaced, spaces tidied, at most 300 characters. */
export function redactQuestion(text: string): string {
  const clean = redactPersonalData(text).replace(/\s+/g, ' ').trim()
  return clean.length > MAX_QUESTION ? clean.slice(0, MAX_QUESTION - 1) + '…' : clean
}

/** Groups "Fiyat nedir?" and "fiyat nedir" together. */
export function normalizeQuestion(text: string): string {
  return fold(text) || text.trim().toLowerCase()
}

export interface UnansweredQuestion {
  question: string
  /** Language the question was asked in. */
  locale: string
  count: number
}

export interface DislikedAnswer {
  /** The entry that answered, or the normalized question when no entry did. */
  key: string
  entry: string | null
  question: string
  down: number
  up: number
  asked: number
}

export interface EvaStats {
  days: number
  total: number
  /** Share (0–1) of questions where no hand-off to a person was offered; null with no questions. */
  deflection: number | null
  fallbackRate: number | null
  smartRate: number | null
  handoffClicks: number
  up: number
  down: number
  /** Share (0–1) of votes that are 👍; null with no votes. */
  upRatio: number | null
  medianMs: number | null
  unanswered: UnansweredQuestion[]
  disliked: DislikedAnswer[]
}

const DAY = 24 * 3600 * 1000

function median(values: number[]): number | null {
  if (values.length === 0) return null
  const s = [...values].sort((a, b) => a - b)
  const mid = s.length >> 1
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2)
}

function share(part: number, whole: number): number | null {
  return whole ? part / whole : null
}

/** The numbers shown in Admin → E.V.A → Statistics, for the last `days` days. */
export function computeStats(rows: EvaEventRow[], days: number, now: number = Date.now(), limit = 10): EvaStats {
  const since = now - days * DAY
  const inWindow = rows.filter((r) => {
    const t = Date.parse(r.at)
    return t >= since && t <= now + DAY
  })
  const answers = inWindow.filter((r) => r.kind === 'answer')
  const feedback = inWindow.filter((r) => r.kind === 'feedback')
  const total = answers.length

  const count = (fn: (r: EvaEventRow) => boolean) => answers.filter(fn).length
  const up = feedback.filter((r) => r.vote === 'up').length
  const down = feedback.filter((r) => r.vote === 'down').length

  // Questions E.V.A could not answer, grouped by their normalized text, newest wording shown.
  const unansweredMap = new Map<string, UnansweredQuestion & { last: number }>()
  for (const a of answers) {
    if (a.source !== 'fallback' || !a.question) continue
    const key = normalizeQuestion(a.question)
    if (!key) continue
    const at = Date.parse(a.at)
    const group = unansweredMap.get(key)
    if (!group) unansweredMap.set(key, { question: a.question, locale: a.locale ?? 'en', count: 1, last: at })
    else {
      group.count++
      if (at >= group.last) {
        group.question = a.question
        group.locale = a.locale ?? group.locale
        group.last = at
      }
    }
  }
  const unanswered = [...unansweredMap.values()]
    .sort((a, b) => b.count - a.count || b.last - a.last)
    .slice(0, limit)
    .map(({ question, locale, count: n }) => ({ question, locale, count: n }))

  // Answers that got 👎, joined to their answer row (votes whose answer is gone are counted above but can't be listed).
  const byRef = new Map(rows.filter((r) => r.kind === 'answer').map((r) => [r.ref, r]))
  const keyOf = (a: EvaEventRow) => a.entry || `q:${normalizeQuestion(a.question ?? '')}`
  const asked = new Map<string, number>()
  for (const a of answers) asked.set(keyOf(a), (asked.get(keyOf(a)) ?? 0) + 1)
  const dislikedMap = new Map<string, DislikedAnswer>()
  for (const f of feedback) {
    const a = byRef.get(f.ref)
    if (!a) continue
    const key = keyOf(a)
    let group = dislikedMap.get(key)
    if (!group) {
      group = { key, entry: a.entry || null, question: a.question ?? '', down: 0, up: 0, asked: asked.get(key) ?? 0 }
      dislikedMap.set(key, group)
    }
    if (f.vote === 'down') group.down++
    else group.up++
  }
  const disliked = [...dislikedMap.values()]
    .filter((g) => g.down > 0)
    .sort((a, b) => b.down - a.down || a.up - b.up)
    .slice(0, limit)

  return {
    days,
    total,
    deflection: share(count((r) => !r.handoff), total),
    fallbackRate: share(count((r) => r.source === 'fallback'), total),
    smartRate: share(count((r) => !!r.smart), total),
    handoffClicks: inWindow.filter((r) => r.kind === 'handoff').length,
    up,
    down,
    upRatio: share(up, up + down),
    medianMs: median(answers.map((r) => r.ms).filter((m): m is number => typeof m === 'number')),
    unanswered,
    disliked
  }
}
