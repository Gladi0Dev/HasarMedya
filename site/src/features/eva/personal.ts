import { pick } from '../../content/types'
import { type LastCheck, isStale } from '../member/lastCheck'
import { type MemberSnapshot, nextLesson } from '../member/snapshot'
import { type CourseRec, recommendCourses } from '../recommend/courses'
import { lessonsForFindings } from '../recommend/findings'
import { recommendGames } from '../recommend/games'
import { idsWith } from '../library/types'
import { levelProgress } from '../xp/level'
import type { BrainContext, Reply, ReplyLink } from './brain'

// E.V.A's answers about the member: the last recording check, progress, games and lists. Everything is
// computed here, in the browser, from the MemberSnapshot; nothing is sent anywhere.
//
// For the recording, E.V.A never hears the audio. It reads the numbers the recording check measured and
// the findings its rules produced, and says so. Wording of the findings comes from the Academy's own
// texts (t.academy.check.findings), so nothing here invents a threshold.

/**
 * Same text as formatDb() in academy/audio.ts (a test keeps them equal). It is copied rather than imported
 * because audio.ts also holds the long texts of the recording check, and importing it here would pull
 * all of them into the main bundle, where E.V.A lives.
 */
export function formatDb(db: number, locale: string): string {
  if (db <= -119.95) return '≤ -120 dBFS'
  return `${new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(db)} dBFS`
}

export type PersonalIntent = 'recording' | 'myprogress' | 'mygames' | 'mylists'

export const PERSONAL_INTENTS: readonly string[] = ['recording', 'myprogress', 'mygames', 'mylists']

const lessonLink = (ctx: BrainContext, title: { tr: string; en: string }, id: string): ReplyLink => ({
  label: ctx.t.evaMember.openLesson(pick(title, ctx.locale)),
  to: `/academy/lesson/${id}`
})

function recordingReply(m: MemberSnapshot, ctx: BrainContext, now: Date): Reply {
  const { t, locale } = ctx
  const r = t.evaMember.recording
  const check: LastCheck | null = m.check
  const checkLink: ReplyLink = { label: r.openCheck, to: '/academy/check' }
  if (!check) return { text: `${r.intro}\n${r.none}\n${r.private}`, links: [checkLink], source: 'intent' }

  const x = check.metrics
  const nf = (n: number, digits: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n)
  const channels = x.channels === 1 ? r.mono : x.channels === 2 ? r.stereo : r.multi(x.channels)
  const lines = [
    r.intro,
    r.measures({
      date: new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(check.at)),
      seconds: nf(x.durationSec, 1),
      channels,
      peak: formatDb(x.peakDb, locale),
      rms: formatDb(x.rmsDb, locale),
      noise: formatDb(x.noiseFloorDb, locale),
      clipping: new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }).format(x.clippedRatio)
    })
  ]
  const issues = check.findings.filter((f) => f.id !== 'ok')
  if (issues.length === 0) lines.push(r.fine)
  else {
    lines.push(r.problems)
    for (const f of issues.slice(0, 5)) lines.push(`• ${t.academy.check.findings[f.id].title}`)
  }
  lines.push(r.scope)
  if (isStale(check, now)) lines.push(r.stale(Math.floor((now.getTime() - Date.parse(check.at)) / 86_400_000)))

  const links: ReplyLink[] = lessonsForFindings(issues, m.courses).map((p) => lessonLink(ctx, p.lesson.title, p.lesson.id))
  links.push(checkLink)
  return { text: lines.join('\n'), links, source: 'intent' }
}

function courseLine(rec: CourseRec, ctx: BrainContext): string {
  const { t, locale } = ctx
  const title = pick(rec.course.title, locale)
  const why = t.recommend.reasons[rec.reason.kind]
  const lesson = rec.lesson ? `: ${pick(rec.lesson.title, locale)}` : ''
  return `• ${title}${lesson} (${why})`
}

function progressReply(m: MemberSnapshot, ctx: BrainContext): Reply {
  const { t, locale } = ctx
  const p = t.evaMember.progress
  const { level, needed, current } = levelProgress(m.xp)
  const lines = [p.status(level, t.xp.ranks[m.rank], m.xp, needed - current)]
  const links: ReplyLink[] = []

  if (!m.academyReady) {
    lines.push(p.academyLoading)
    return { text: lines.join('\n'), links: [{ label: p.openAcademy, to: '/academy' }], source: 'intent' }
  }
  const next = nextLesson(m)
  if (next) {
    lines.push(t.evaMember.nextLesson(`${pick(next.lesson.title, locale)} (${pick(next.course.title, locale)})`))
    links.push(lessonLink(ctx, next.lesson.title, next.lesson.id))
  } else lines.push(p.nothingStarted)

  const recs = recommendCourses(m, m.courses, 4).filter((r) => r.reason.kind !== 'continue')
  if (recs.length) {
    lines.push(p.suggestions)
    for (const r of recs) {
      lines.push(courseLine(r, ctx))
      // A suggested lesson opens that lesson; two lessons of one course must not become two identical buttons.
      links.push(
        r.lesson
          ? lessonLink(ctx, r.lesson.title, r.lesson.id)
          : { label: t.evaMember.openCourse(pick(r.course.title, locale)), to: `/academy/course/${r.course.slug}` }
      )
    }
  } else lines.push(p.none)
  const unique = links.filter((l, i) => links.findIndex((o) => o.to === l.to) === i)
  return { text: lines.join('\n'), links: unique.slice(0, 5), source: 'intent' }
}

function gamesReply(m: MemberSnapshot, ctx: BrainContext): Reply {
  const { t, locale, content } = ctx
  const g = t.evaMember.games
  const recs = recommendGames(m, content.games, 3)
  const links: ReplyLink[] = [{ label: t.eva.openWizard, to: '/wizard' }]
  if (recs.items.length === 0) return { text: g.empty, links, source: 'intent' }
  const lines = [recs.basis === 'prefs' ? g.prefs : g.mix]
  for (const { game } of recs.items) lines.push(`• ${game.name}${game.year ? ` (${game.year})` : ''}: ${pick(game.why, locale)}`)
  if (recs.tryWizard) lines.push(g.tryWizard)
  lines.push(g.marksHint)
  return { text: lines.join('\n'), links, games: recs.items.map((r) => ({ id: r.game.id, name: r.game.name })), source: 'intent' }
}

function listsReply(m: MemberSnapshot, ctx: BrainContext): Reply {
  const { t, locale, content } = ctx
  const l = t.evaMember.lists
  const gameName = (id: string) => content.games.find((x) => x.id === id)?.name
  const names = (ids: string[]) => ids.map(gameName).filter((n): n is string => !!n)
  const want = names(idsWith(m.marks, 'game', 'want'))
  const played = names(idsWith(m.marks, 'game', 'played'))
  const interested = idsWith(m.marks, 'course', 'interested')
    .map((id) => m.courses.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => !!c)
  const taken = m.courses.filter((c) => c.done > 0)

  const lines: string[] = []
  const section = (title: string, items: string[]) => {
    if (items.length) lines.push(title, ...items.slice(0, 8).map((i) => `• ${i}`))
  }
  section(l.want, want)
  section(l.played, played)
  section(l.interested, interested.map((c) => pick(c.title, locale)))
  section(l.taken, taken.map((c) => `${pick(c.title, locale)} (${l.progress(c.done, c.total)})`))
  if (!m.academyReady && (interested.length === 0 || taken.length === 0)) lines.push(l.academyLoading)
  if (lines.length === 0) lines.push(l.empty)
  return { text: lines.join('\n'), links: [{ label: l.open, to: '/profile' }], source: 'intent' }
}

/** The answer to a personal question. Without a signed-in member it only says how to sign in. */
export function personalReply(intent: PersonalIntent, ctx: BrainContext, now: Date = new Date()): Reply {
  const base: Partial<Reply> = { confident: true, intent, personal: true }
  const m = ctx.member
  if (!m) return { text: ctx.t.evaMember.signIn, source: 'intent', ...base }
  const reply =
    intent === 'recording' ? recordingReply(m, ctx, now) : intent === 'myprogress' ? progressReply(m, ctx) : intent === 'mygames' ? gamesReply(m, ctx) : listsReply(m, ctx)
  return { ...reply, ...base }
}

/** Personal game suggestions for the generic "games" intent; null when the member has no wizard answers (the old reply is used). */
export function personalGames(ctx: BrainContext): Reply | null {
  const m = ctx.member
  if (!m || !m.wizard) return null
  return gamesReply(m, ctx)
}
