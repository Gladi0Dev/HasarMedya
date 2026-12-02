import type { AudioMetrics, Finding, FindingId, Level, SourceInfo } from '../academy/audio'
import { local } from '../../lib/storage'
import { notifyMember } from './events'

// The member's last recording check, kept in this browser (key `hasar:last-check`).
//
// Privacy: only the summary numbers of AudioMetrics and the rule findings (ids and levels) are kept, with
// the time. Never the file, its name, any samples or the member's note. The list is keyed by member id so
// someone else signing in on the same browser does not see it, and nothing is kept when signed out.

const KEY = 'last-check'
/** A check older than this many days is called out as old. */
export const STALE_DAYS = 7

export interface LastCheck {
  /** ISO time the check finished. */
  at: string
  metrics: AudioMetrics
  findings: Finding[]
}

// The `satisfies` makes this list fail to compile when a finding id is added to audio.ts and not here.
const FINDING_IDS = {
  ok: true,
  empty: true,
  'too-short': true,
  clipping: true,
  'hot-peak': true,
  'too-quiet': true,
  'noise-high': true,
  'noise-problem': true,
  'low-sample-rate': true,
  multichannel: true,
  'bit-depth': true,
  'not-wav': true,
  'dc-offset': true,
  'mostly-silent': true
} as const satisfies Record<FindingId, true>

const LEVELS: readonly Level[] = ['ok', 'warn', 'problem']

const num = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null

/** Copies the numbers out of a metrics object and nothing else (no extra field can ride along). */
export function pickMetrics(m: AudioMetrics): AudioMetrics | null {
  const durationSec = num(m.durationSec, 0, 86_400)
  const channels = num(m.channels, 0, 64)
  const sampleRate = num(m.sampleRate, 0, 1_000_000)
  const peakDb = num(m.peakDb, -200, 20)
  const rmsDb = num(m.rmsDb, -200, 20)
  const clippedRatio = num(m.clippedRatio, 0, 1)
  const clippedSamples = num(m.clippedSamples, 0, 1e12)
  const longestClipRun = num(m.longestClipRun, 0, 1e12)
  const silenceRatio = num(m.silenceRatio, 0, 1)
  const noiseFloorDb = num(m.noiseFloorDb, -200, 20)
  const dcOffset = num(m.dcOffset, 0, 1)
  if (
    durationSec === null ||
    channels === null ||
    sampleRate === null ||
    peakDb === null ||
    rmsDb === null ||
    clippedRatio === null ||
    clippedSamples === null ||
    longestClipRun === null ||
    silenceRatio === null ||
    noiseFloorDb === null ||
    dcOffset === null
  )
    return null
  let source: SourceInfo | undefined
  const s = m.source as Partial<SourceInfo> | undefined
  if (s && (s.format === 'wav' || s.format === 'other')) {
    source = {
      format: s.format,
      sampleRate: num(s.sampleRate, 1, 1_000_000),
      bitDepth: num(s.bitDepth, 1, 64),
      channels: num(s.channels, 1, 64)
    }
  }
  return { durationSec, channels, sampleRate, peakDb, rmsDb, clippedRatio, clippedSamples, longestClipRun, silenceRatio, noiseFloorDb, dcOffset, ...(source ? { source } : {}) }
}

/** Checks and cleans a stored value; null when it isn't a usable check. */
export function sanitizeCheck(raw: unknown): LastCheck | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as { at?: unknown; metrics?: unknown; findings?: unknown }
  if (typeof r.at !== 'string' || Number.isNaN(Date.parse(r.at))) return null
  if (!r.metrics || typeof r.metrics !== 'object' || !Array.isArray(r.findings)) return null
  const metrics = pickMetrics(r.metrics as AudioMetrics)
  if (!metrics) return null
  const findings: Finding[] = []
  for (const f of r.findings.slice(0, 20)) {
    const x = f as { id?: unknown; level?: unknown }
    if (typeof x?.id === 'string' && x.id in FINDING_IDS && LEVELS.includes(x.level as Level)) {
      findings.push({ id: x.id as FindingId, level: x.level as Level })
    }
  }
  return { at: r.at, metrics, findings }
}

export function isStale(check: LastCheck, now: Date = new Date(), days: number = STALE_DAYS): boolean {
  return now.getTime() - Date.parse(check.at) > days * 86_400_000
}

type Store = Record<string, unknown>

function readStore(): Store {
  const raw = local.get<unknown>(KEY, {})
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Store) : {}
}

/** Keeps the result of a finished check for this member. Does nothing when nobody is signed in. */
export function saveLastCheck(userId: string | null | undefined, metrics: AudioMetrics, findings: Finding[], now: Date = new Date()): void {
  if (!userId) return
  const check = sanitizeCheck({ at: now.toISOString(), metrics, findings })
  if (!check) return
  local.set(KEY, { ...readStore(), [userId]: check })
  notifyMember()
}

export function loadLastCheck(userId: string | null | undefined): LastCheck | null {
  if (!userId) return null
  return sanitizeCheck(readStore()[userId])
}
