import { redactPersonalData } from '../forum/pii'
import { type MemberSnapshot, isStarted, nextLesson } from '../member/snapshot'

// The only member data that may go to the language model, and only when the member switched on
// "E.V.A can use my profile" (key hasar:eva-profile). A short whitelist, built field by field: a field
// added to MemberSnapshot later does NOT go out unless it is added here AND in the server's whitelist
// (supabase/functions/_shared/eva-chat-core.mjs, parseMember).
//
// Sent:    display name (personal data masked, 40 characters), level, rank letter, XP,
//          up to 5 courses (title, lessons done, lessons in all), the title of the next lesson,
//          and from the last recording check: the date, eight summary numbers and the finding ids.
// Never:   role, user id, user name, trivia score, wizard answers, marks (game and course lists),
//          the audio, its file name, the member's note, any other check field.

export interface RemoteMember {
  displayName: string
  level: number
  rank: string
  xp: number
  courses: Array<{ title: string; done: number; total: number }>
  nextLesson?: string
  check?: {
    /** YYYY-MM-DD */
    date: string
    durationSec: number
    channels: number
    peakDb: number
    rmsDb: number
    noiseFloorDb: number
    clippedRatio: number
    longestClipRun: number
    silenceRatio: number
    findings: string[]
  }
}

const round = (n: number, digits: number) => {
  const k = 10 ** digits
  return Math.round(n * k) / k
}

export function buildMemberFacts(m: MemberSnapshot, locale: string): RemoteMember {
  const lang = locale === 'tr' ? 'tr' : 'en'
  const title = (t: { tr: string; en: string }) => (t[lang] || t.en).slice(0, 80)
  // Started courses first, then finished ones; courses with no progress say nothing about the member.
  const courses = [...m.courses.filter(isStarted), ...m.courses.filter((c) => c.total > 0 && c.done >= c.total)]
    .slice(0, 5)
    .map((c) => ({ title: title(c.title), done: c.done, total: c.total }))
  const next = nextLesson(m)
  const out: RemoteMember = {
    displayName: redactPersonalData(m.name).slice(0, 40),
    level: m.level,
    rank: m.rank,
    xp: m.xp,
    courses
  }
  if (next) out.nextLesson = title(next.lesson.title)
  if (m.check) {
    const x = m.check.metrics
    out.check = {
      date: m.check.at.slice(0, 10),
      durationSec: round(x.durationSec, 1),
      channels: x.channels,
      peakDb: round(x.peakDb, 1),
      rmsDb: round(x.rmsDb, 1),
      noiseFloorDb: round(x.noiseFloorDb, 1),
      clippedRatio: round(x.clippedRatio, 4),
      longestClipRun: x.longestClipRun,
      silenceRatio: round(x.silenceRatio, 2),
      findings: m.check.findings.map((f) => f.id).slice(0, 14)
    }
  }
  return out
}

/** Where the member's choice is kept. */
export const PROFILE_KEY = 'eva-profile'
